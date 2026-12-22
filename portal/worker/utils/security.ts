import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { AppContext, AuthSession, AuthUser, EnvBindings } from '../types';
import { hashPassword, randomId, sha256Hex } from './crypto';

export const SESSION_COOKIE = 'wla_portal_sid';

/** Kişisel verileri (11 haneli TC no vb.) log özetinden temizler */
export function redactPII(text: string): string {
  return String(text || '')
    .replace(/\b\d{11}\b/g, '[TC-MASKELI]')
    .slice(0, 480);
}

export async function writeAuditLog(
  db: D1Database,
  params: {
    actorUserId?: string | null;
    actorRole?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    studentId?: string | null;
    summary: string;
  }
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, student_id, summary)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        randomId('aud'),
        params.actorUserId ?? null,
        params.actorRole ?? null,
        params.action,
        params.entityType,
        params.entityId ?? null,
        params.studentId ?? null,
        redactPII(params.summary)
      )
      .run();
  } catch {
    // Audit failure should not crash request, never console.log PII
  }
}

export async function checkRateLimit(
  db: D1Database,
  bucketKey: string,
  maxHits: number,
  windowSeconds: number
): Promise<boolean> {
  const nowSec = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare('SELECT hit_count, window_start FROM rate_limits WHERE bucket_key = ?')
    .bind(bucketKey)
    .first<{ hit_count: number; window_start: number }>();

  if (!row || nowSec - row.window_start >= windowSeconds) {
    await db
      .prepare(
        `INSERT INTO rate_limits (bucket_key, hit_count, window_start) VALUES (?, 1, ?)
         ON CONFLICT(bucket_key) DO UPDATE SET hit_count = 1, window_start = excluded.window_start`
      )
      .bind(bucketKey, nowSec)
      .run();
    return true;
  }
  if (row.hit_count >= maxHits) return false;
  await db
    .prepare('UPDATE rate_limits SET hit_count = hit_count + 1 WHERE bucket_key = ?')
    .bind(bucketKey)
    .run();
  return true;
}

export async function getClientIpHash(c: Context<AppContext>): Promise<string> {
  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'local';
  return (await sha256Hex(ip)).slice(0, 24);
}

/** İlk kurulumda sistemde hiç ADMIN yoksa yetkili başlangıç Admin hesabını hazırlar */
export async function ensureInitialAdmin(env: EnvBindings): Promise<void> {
  const existing = await env.DB.prepare("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").first();
  if (existing) return;
  const email = (env.INITIAL_ADMIN_EMAIL || 'wlanguageacademy@gmail.com').trim().toLowerCase();
  // Sabit parola yalnızca yerel geliştirmede geçerlidir. Production'da secret tanımlanana
  // kadar hiçbir admin hesabı açılmaz: wrangler secret put INITIAL_ADMIN_PASSWORD --env production
  const initialPass =
    env.INITIAL_ADMIN_PASSWORD || (env.APP_ENV === 'development' ? 'Wla2026!Admin' : '');
  if (initialPass.length < 10) return;
  const pwHash = await hashPassword(initialPass);
  const id = randomId('usr');
  await env.DB.prepare(
    `INSERT OR IGNORE INTO users (id, email, full_name, password_hash, role, is_active, must_change_password)
     VALUES (?, ?, 'W Language Academy Yönetici', ?, 'ADMIN', 1, 0)`
  )
    .bind(id, email, pwHash)
    .run();
}

export async function requireAuth(c: Context<AppContext>, next: Next) {
  const rawToken = getCookie(c, SESSION_COOKIE);
  if (!rawToken) {
    return c.json({ ok: false, error: 'Oturum açmanız gerekiyor.' }, 401);
  }
  const tokenHash = await sha256Hex(rawToken);
  const row = await c.env.DB.prepare(
    `SELECT s.id as sid, s.user_id, s.csrf_token, s.expires_at,
            u.email, u.phone, u.full_name, u.role, u.is_active, u.must_change_password
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? LIMIT 1`
  )
    .bind(tokenHash)
    .first<{
      sid: string;
      user_id: string;
      csrf_token: string;
      expires_at: string;
      email: string;
      phone: string | null;
      full_name: string;
      role: 'ADMIN' | 'PARENT';
      is_active: number;
      must_change_password: number;
    }>();

  if (!row || !row.is_active || new Date(row.expires_at).getTime() < Date.now()) {
    return c.json({ ok: false, error: 'Oturum süreniz doldu. Lütfen tekrar giriş yapın.' }, 401);
  }

  // State-changing requests must validate CSRF token
  const method = c.req.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const csrf = c.req.header('X-CSRF-Token');
    if (!csrf || csrf !== row.csrf_token) {
      return c.json({ ok: false, error: 'Güvenlik doğrulaması (CSRF) başarısız. Sayfayı yenileyip tekrar deneyin.' }, 403);
    }
  }

  const user: AuthUser = {
    id: row.user_id,
    email: row.email,
    phone: row.phone,
    full_name: row.full_name,
    role: row.role,
    must_change_password: row.must_change_password
  };
  const session: AuthSession = {
    id: row.sid,
    user_id: row.user_id,
    csrf_token: row.csrf_token,
    expires_at: row.expires_at
  };
  c.set('user', user);
  c.set('session', session);

  if (user.role === 'PARENT') {
    const p = await c.env.DB.prepare('SELECT id FROM parents WHERE user_id = ? AND deleted_at IS NULL LIMIT 1')
      .bind(user.id)
      .first<{ id: string }>();
    c.set('parentId', p?.id ?? null);
  } else {
    c.set('parentId', null);
  }

  await next();
}

export async function requireAdmin(c: Context<AppContext>, next: Next) {
  const user = c.get('user');
  if (!user || user.role !== 'ADMIN') {
    return c.json({ ok: false, error: 'Bu işlem için yönetici (ADMIN) yetkisi gereklidir.' }, 403);
  }
  await next();
}

export async function requireParent(c: Context<AppContext>, next: Next) {
  const user = c.get('user');
  if (!user || user.role !== 'PARENT') {
    return c.json({ ok: false, error: 'Bu alan yalnızca veli hesapları içindir.' }, 403);
  }
  await next();
}
