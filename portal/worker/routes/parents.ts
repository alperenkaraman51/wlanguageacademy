import { Hono } from 'hono';
import { maskTcNo, normalizeDateISO, normalizePhone, validateTcNoFormat } from '../../shared/constants';
import { AppContext } from '../types';
import { hashPassword, randomId, randomToken, sha256Hex } from '../utils/crypto';
import { requireAdmin, requireAuth, writeAuditLog } from '../utils/security';

export const parentRoutes = new Hono<AppContext>();
parentRoutes.use('*', requireAuth, requireAdmin);

parentRoutes.get('/', async (c) => {
  const q = (c.req.query('q') || '').trim().toLowerCase();
  const { results } = await c.env.DB.prepare(
    `SELECT p.*, u.email AS account_email, u.is_active AS account_active, u.last_login_at,
            (SELECT COUNT(*) FROM parent_student_relationships psr
             JOIN students s ON s.id = psr.student_id
             WHERE psr.parent_id = p.id AND s.deleted_at IS NULL) AS student_count,
            (SELECT GROUP_CONCAT(s.first_name || ' ' || s.last_name, ', ')
             FROM parent_student_relationships psr
             JOIN students s ON s.id = psr.student_id
             WHERE psr.parent_id = p.id AND s.deleted_at IS NULL) AS student_names
     FROM parents p
     LEFT JOIN users u ON u.id = p.user_id
     WHERE p.deleted_at IS NULL
     ORDER BY p.created_at DESC`
  ).all<Record<string, unknown>>();

  const list = results
    .map((r) => ({
      id: r.id,
      user_id: r.user_id,
      full_name: r.full_name,
      tc_no_masked: maskTcNo(r.tc_no as string | null),
      tc_no: r.tc_no,
      phone: r.phone,
      email: r.email,
      occupation: r.occupation,
      birth_place: r.birth_place,
      birth_date: r.birth_date,
      address: r.address,
      notes: r.notes,
      student_count: Number(r.student_count || 0),
      student_names: r.student_names || '',
      has_account: Boolean(r.user_id),
      account_email: r.account_email,
      account_active: Boolean(r.account_active),
      last_login_at: r.last_login_at,
      created_at: r.created_at
    }))
    .filter((p) => {
      if (!q) return true;
      const hay = [p.full_name, p.phone, p.email, p.student_names, p.occupation].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });

  return c.json({ ok: true, parents: list });
});

parentRoutes.post('/', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const fullName = String(body.full_name || '').trim();
  if (!fullName) return c.json({ ok: false, error: 'Veli adı soyadı zorunludur.' }, 400);

  const tcCheck = validateTcNoFormat(body.tc_no);
  if (!tcCheck.valid) return c.json({ ok: false, error: tcCheck.reason }, 400);

  const email = body.email?.trim().toLowerCase() || null;
  const stmts: D1PreparedStatement[] = [];
  let userId: string | null = null;
  let inviteToken: string | null = null;

  if (body.create_account) {
    if (!email) return c.json({ ok: false, error: 'Veli giriş hesabı oluşturmak için e-posta adresi zorunludur.' }, 400);
    const ex = await c.env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(email).first();
    if (ex) return c.json({ ok: false, error: 'Bu e-posta adresi zaten bir kullanıcı hesabında kayıtlı.' }, 409);

    userId = randomId('usr');
    const tempPass = body.password?.trim() || randomToken(6);
    const pwHash = await hashPassword(tempPass);
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO users (id, email, phone, full_name, password_hash, role, is_active, must_change_password)
         VALUES (?, ?, ?, ?, ?, 'PARENT', 1, ?)`
      ).bind(userId, email, normalizePhone(body.phone), fullName, pwHash, body.password ? 0 : 1)
    );

    inviteToken = randomToken(24);
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO password_reset_tokens (id, user_id, token_hash, purpose, expires_at)
         VALUES (?, ?, ?, 'INVITE', ?)`
      ).bind(randomId('prt'), userId, await sha256Hex(inviteToken), new Date(Date.now() + 14 * 86400_000).toISOString())
    );
  }

  const parentId = randomId('par');
  stmts.push(
    c.env.DB.prepare(
      `INSERT INTO parents (id, user_id, full_name, tc_no, tc_no_hash, phone, email, occupation, birth_place, birth_date, address, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      parentId,
      userId,
      fullName,
      tcCheck.cleaned,
      tcCheck.cleaned ? await sha256Hex(`tc:${tcCheck.cleaned}`) : null,
      normalizePhone(body.phone),
      email,
      body.occupation?.trim() || null,
      body.birth_place?.trim() || null,
      normalizeDateISO(body.birth_date),
      body.address?.trim() || null,
      body.notes?.trim() || null,
      actor.id
    )
  );

  if (Array.isArray(body.student_ids)) {
    for (const sid of body.student_ids) {
      stmts.push(
        c.env.DB.prepare(
          `INSERT OR IGNORE INTO parent_student_relationships (id, parent_id, student_id, relation_type, is_primary, is_financial_responsible)
           VALUES (?, ?, ?, ?, 1, 1)`
        ).bind(randomId('psr'), parentId, sid, body.relation_type || 'Veli')
      );
    }
  }

  await c.env.DB.batch(stmts);
  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_PARENT',
    entityType: 'PARENT',
    entityId: parentId,
    summary: `Veli kaydı oluşturuldu: ${fullName} (${userId ? 'Hesaplı' : 'Hesapsız'})`
  });

  return c.json({
    ok: true,
    id: parentId,
    user_id: userId,
    invite_url: inviteToken ? `/portal/login?invite=${inviteToken}` : null
  });
});

parentRoutes.put('/:id', async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const existing = await c.env.DB.prepare('SELECT * FROM parents WHERE id = ? AND deleted_at IS NULL').bind(id).first<Record<string, unknown>>();
  if (!existing) return c.json({ ok: false, error: 'Veli kaydı bulunamadı.' }, 404);

  const tcCheck = validateTcNoFormat(body.tc_no !== undefined ? body.tc_no : existing.tc_no);
  if (!tcCheck.valid) return c.json({ ok: false, error: tcCheck.reason }, 400);

  const fullName = String(body.full_name ?? existing.full_name).trim();
  const email = body.email !== undefined ? body.email?.trim().toLowerCase() || null : (existing.email as string | null);

  await c.env.DB.prepare(
    `UPDATE parents SET full_name = ?, tc_no = ?, tc_no_hash = ?, phone = ?, email = ?, occupation = ?, birth_place = ?, birth_date = ?, address = ?, notes = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      fullName,
      tcCheck.cleaned,
      tcCheck.cleaned ? await sha256Hex(`tc:${tcCheck.cleaned}`) : null,
      body.phone !== undefined ? normalizePhone(body.phone) : existing.phone,
      email,
      body.occupation !== undefined ? body.occupation || null : existing.occupation,
      body.birth_place !== undefined ? body.birth_place || null : existing.birth_place,
      body.birth_date !== undefined ? normalizeDateISO(body.birth_date) : existing.birth_date,
      body.address !== undefined ? body.address || null : existing.address,
      body.notes !== undefined ? body.notes || null : existing.notes,
      id
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'UPDATE_PARENT',
    entityType: 'PARENT',
    entityId: id,
    summary: `Veli bilgileri güncellendi: ${fullName}`
  });
  return c.json({ ok: true });
});

// Hesabı olmayan mevcut bir veliye sonradan Veli Portal giriş hesabı açma
parentRoutes.post('/:id/create-account', async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const parent = await c.env.DB.prepare('SELECT * FROM parents WHERE id = ? AND deleted_at IS NULL').bind(id).first<Record<string, unknown>>();
  if (!parent) return c.json({ ok: false, error: 'Veli kaydı bulunamadı.' }, 404);
  if (parent.user_id) return c.json({ ok: false, error: 'Bu velinin zaten aktif bir giriş hesabı bulunuyor.' }, 409);

  const email = (body.email || parent.email || '').toString().trim().toLowerCase();
  if (!email) return c.json({ ok: false, error: 'Hesap oluşturmak için e-posta adresi girilmelidir.' }, 400);

  const ex = await c.env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(email).first();
  if (ex) return c.json({ ok: false, error: 'Bu e-posta başka bir kullanıcı tarafından kullanılıyor.' }, 409);

  const userId = randomId('usr');
  const rawPass = body.password?.trim() || randomToken(6);
  const pwHash = await hashPassword(rawPass);
  const inviteToken = randomToken(24);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO users (id, email, phone, full_name, password_hash, role, is_active, must_change_password)
       VALUES (?, ?, ?, ?, ?, 'PARENT', 1, ?)`
    ).bind(userId, email, parent.phone || null, parent.full_name, pwHash, body.password ? 0 : 1),
    c.env.DB.prepare(`UPDATE parents SET user_id = ?, email = ?, updated_at = datetime('now') WHERE id = ?`).bind(userId, email, id),
    c.env.DB.prepare(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, purpose, expires_at)
       VALUES (?, ?, ?, 'INVITE', ?)`
    ).bind(randomId('prt'), userId, await sha256Hex(inviteToken), new Date(Date.now() + 14 * 86400_000).toISOString())
  ]);

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_PARENT_ACCOUNT',
    entityType: 'PARENT',
    entityId: id,
    summary: `${parent.full_name} için veli portalı giriş hesabı oluşturuldu.`
  });

  return c.json({
    ok: true,
    user_id: userId,
    invite_url: `/portal/login?invite=${inviteToken}`
  });
});

// Veli davet / parola sıfırlama bağlantısı üretme
parentRoutes.post('/:id/invite-link', async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const parent = await c.env.DB.prepare('SELECT id, user_id, full_name FROM parents WHERE id = ? AND deleted_at IS NULL')
    .bind(id)
    .first<{ id: string; user_id: string | null; full_name: string }>();
  if (!parent || !parent.user_id) return c.json({ ok: false, error: 'Önce veli için kullanıcı hesabı oluşturulmalıdır.' }, 400);

  if (body.new_password?.trim()) {
    if (body.new_password.trim().length < 8) {
      return c.json({ ok: false, error: 'Parola en az 8 karakter olmalıdır.' }, 400);
    }
    const pwHash = await hashPassword(body.new_password.trim());
    await c.env.DB.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(pwHash, parent.user_id)
      .run();
  }

  const token = randomToken(24);
  await c.env.DB.prepare(
    `INSERT INTO password_reset_tokens (id, user_id, token_hash, purpose, expires_at)
     VALUES (?, ?, ?, 'RESET', ?)`
  )
    .bind(randomId('prt'), parent.user_id, await sha256Hex(token), new Date(Date.now() + 7 * 86400_000).toISOString())
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'PARENT_PASSWORD_RESET_LINK',
    entityType: 'PARENT',
    entityId: id,
    summary: `${parent.full_name} için davet/parola yenileme bağlantısı üretildi.`
  });

  return c.json({ ok: true, invite_url: `/portal/login?invite=${token}` });
});
