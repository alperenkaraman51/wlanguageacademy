import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { AppContext } from '../types';
import { hashPassword, randomId, randomToken, sha256Hex, verifyPassword } from '../utils/crypto';
import {
  checkRateLimit,
  ensureInitialAdmin,
  getClientIpHash,
  requireAdmin,
  requireAuth,
  SESSION_COOKIE,
  writeAuditLog
} from '../utils/security';

export const authRoutes = new Hono<AppContext>();

const loginSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.'),
  password: z.string().min(1, 'Parola zorunludur.')
});

authRoutes.post('/login', async (c) => {
  await ensureInitialAdmin(c.env);
  const ipHash = await getClientIpHash(c);
  const allowed = await checkRateLimit(c.env.DB, `login:${ipHash}`, 12, 300);
  if (!allowed) {
    return c.json({ ok: false, error: 'Çok fazla başarısız deneme yapıldı. Lütfen 5 dakika sonra tekrar deneyin.' }, 429);
  }

  const parsed = loginSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Geçersiz giriş bilgisi.' }, 400);
  }

  const email = parsed.data.email.toLowerCase();
  const user = await c.env.DB.prepare(
    `SELECT id, email, phone, full_name, password_hash, role, is_active, must_change_password
     FROM users WHERE lower(email) = ? LIMIT 1`
  )
    .bind(email)
    .first<{
      id: string;
      email: string;
      phone: string | null;
      full_name: string;
      password_hash: string;
      role: 'ADMIN' | 'PARENT';
      is_active: number;
      must_change_password: number;
    }>();

  if (!user || !user.is_active) {
    return c.json({ ok: false, error: 'E-posta veya parola hatalı.' }, 401);
  }

  const ok = await verifyPassword(parsed.data.password, user.password_hash);
  if (!ok) {
    return c.json({ ok: false, error: 'E-posta veya parola hatalı.' }, 401);
  }

  const rawSessionToken = randomToken(32);
  const tokenHash = await sha256Hex(rawSessionToken);
  const csrfToken = randomToken(24);
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  const sid = randomId('ses');

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO sessions (id, user_id, token_hash, csrf_token, ip_hash, user_agent, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(sid, user.id, tokenHash, csrfToken, ipHash, (c.req.header('User-Agent') || '').slice(0, 180), expiresAt),
    c.env.DB.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).bind(user.id)
  ]);

  const isSecure = c.req.url.startsWith('https://');
  setCookie(c, SESSION_COOKIE, rawSessionToken, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'Lax',
    path: '/',
    maxAge: 7 * 24 * 3600
  });

  await writeAuditLog(c.env.DB, {
    actorUserId: user.id,
    actorRole: user.role,
    action: 'LOGIN',
    entityType: 'USER',
    entityId: user.id,
    summary: `${user.role} oturumu açıldı (${user.full_name})`
  });

  return c.json({
    ok: true,
    csrfToken,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      full_name: user.full_name,
      role: user.role,
      must_change_password: user.must_change_password
    }
  });
});

authRoutes.post('/logout', requireAuth, async (c) => {
  const session = c.get('session');
  await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run();
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

authRoutes.get('/me', async (c) => {
  await ensureInitialAdmin(c.env);
  // Reuse requireAuth check non-fatally so unauthenticated returns {authenticated:false}
  const cookieHeader = c.req.header('Cookie') || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!match) return c.json({ ok: true, authenticated: false });

  const tokenHash = await sha256Hex(decodeURIComponent(match[1]));
  const row = await c.env.DB.prepare(
    `SELECT s.csrf_token, s.expires_at, u.id, u.email, u.phone, u.full_name, u.role, u.is_active, u.must_change_password
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? LIMIT 1`
  )
    .bind(tokenHash)
    .first<{
      csrf_token: string;
      expires_at: string;
      id: string;
      email: string;
      phone: string | null;
      full_name: string;
      role: 'ADMIN' | 'PARENT';
      is_active: number;
      must_change_password: number;
    }>();

  if (!row || !row.is_active || new Date(row.expires_at).getTime() < Date.now()) {
    return c.json({ ok: true, authenticated: false });
  }

  return c.json({
    ok: true,
    authenticated: true,
    csrfToken: row.csrf_token,
    user: {
      id: row.id,
      email: row.email,
      phone: row.phone,
      full_name: row.full_name,
      role: row.role,
      must_change_password: row.must_change_password
    }
  });
});

authRoutes.post('/change-password', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const schema = z.object({
    currentPassword: z.string().min(1, 'Mevcut parolanızı girin.'),
    newPassword: z.string().min(8, 'Yeni parola en az 8 karakter olmalıdır.')
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ ok: false, error: parsed.error.issues[0]?.message }, 400);

  const user = c.get('user');
  const dbUser = await c.env.DB.prepare('SELECT password_hash FROM users WHERE id = ?')
    .bind(user.id)
    .first<{ password_hash: string }>();
  if (!dbUser || !(await verifyPassword(parsed.data.currentPassword, dbUser.password_hash))) {
    return c.json({ ok: false, error: 'Mevcut parolanız hatalı.' }, 400);
  }
  const newHash = await hashPassword(parsed.data.newPassword);
  await c.env.DB.prepare(
    `UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(newHash, user.id)
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: user.id,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'USER',
    entityId: user.id,
    summary: 'Kullanıcı parolasını güncelledi.'
  });
  return c.json({ ok: true });
});

// Veli davet bağlantısı ile parola belirleme
authRoutes.post('/accept-invite', async (c) => {
  const ipHash = await getClientIpHash(c);
  if (!(await checkRateLimit(c.env.DB, `invite:${ipHash}`, 10, 300))) {
    return c.json({ ok: false, error: 'Çok fazla deneme yapıldı. Lütfen bekleyin.' }, 429);
  }
  const schema = z.object({
    token: z.string().min(16),
    password: z.string().min(8, 'Parola en az 8 karakter olmalıdır.')
  });
  const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ ok: false, error: parsed.error.issues[0]?.message }, 400);

  const tokenHash = await sha256Hex(parsed.data.token);
  const tok = await c.env.DB.prepare(
    `SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ? LIMIT 1`
  )
    .bind(tokenHash)
    .first<{ id: string; user_id: string; expires_at: string; used_at: string | null }>();

  if (!tok || tok.used_at || new Date(tok.expires_at).getTime() < Date.now()) {
    return c.json({ ok: false, error: 'Davet bağlantısı geçersiz veya süresi dolmuş.' }, 400);
  }

  const pwHash = await hashPassword(parsed.data.password);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE users SET password_hash = ?, is_active = 1, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`).bind(pwHash, tok.user_id),
    c.env.DB.prepare(`UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?`).bind(tok.id)
  ]);

  return c.json({ ok: true });
});

// Yalnızca yetkili ADMIN yeni ADMIN oluşturabilir (Öğretmen rolü yoktur)
authRoutes.post('/admins', requireAuth, requireAdmin, async (c) => {
  const schema = z.object({
    full_name: z.string().trim().min(2, 'Ad soyad zorunludur.'),
    email: z.string().trim().email('Geçerli e-posta girin.'),
    phone: z.string().optional().nullable(),
    password: z.string().min(8, 'Parola en az 8 karakter olmalıdır.')
  });
  const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ ok: false, error: parsed.error.issues[0]?.message }, 400);

  const email = parsed.data.email.toLowerCase();
  const exists = await c.env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(email).first();
  if (exists) return c.json({ ok: false, error: 'Bu e-posta adresiyle kayıtlı bir kullanıcı zaten var.' }, 409);

  const id = randomId('usr');
  const pwHash = await hashPassword(parsed.data.password);
  await c.env.DB.prepare(
    `INSERT INTO users (id, email, phone, full_name, password_hash, role, is_active)
     VALUES (?, ?, ?, ?, ?, 'ADMIN', 1)`
  )
    .bind(id, email, parsed.data.phone || null, parsed.data.full_name, pwHash)
    .run();

  const actor = c.get('user');
  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_ADMIN',
    entityType: 'USER',
    entityId: id,
    summary: `Yeni yönetici hesabı oluşturuldu: ${parsed.data.full_name}`
  });

  return c.json({ ok: true, id });
});

authRoutes.get('/admins', requireAuth, requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, email, phone, full_name, is_active, last_login_at, created_at FROM users WHERE role = 'ADMIN' ORDER BY created_at ASC`
  ).all();
  return c.json({ ok: true, admins: results });
});
