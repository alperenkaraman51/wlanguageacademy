import { Hono } from 'hono';
import { z } from 'zod';
import { normalizeDateISO, normalizePhone, validateTcNoFormat } from '../../shared/constants';
import { AppContext } from '../types';
import { randomId, sha256Hex } from '../utils/crypto';
import { checkRateLimit, getClientIpHash, requireAdmin, requireAuth, writeAuditLog } from '../utils/security';
import { generateNextStudentNo } from './students';

export const publicRegisterRoutes = new Hono<AppContext>();
export const adminApplicationRoutes = new Hono<AppContext>();
adminApplicationRoutes.use('*', requireAuth, requireAdmin);

async function generateApplicationNo(db: D1Database): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `BSV-${year}-`;
  const row = await db
    .prepare(`SELECT application_no FROM applications WHERE application_no LIKE ? ORDER BY application_no DESC LIMIT 1`)
    .bind(`${prefix}%`)
    .first<{ application_no: string }>();
  let next = 1;
  if (row?.application_no) {
    const n = parseInt(row.application_no.slice(prefix.length), 10);
    if (Number.isFinite(n)) next = n + 1;
  }
  return `${prefix}${String(next).padStart(4, '0')}`;
}

publicRegisterRoutes.get('/programs', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, code, name, language, level, age_range, duration_text, total_hours, schedule_info, description
     FROM programs WHERE is_active = 1 ORDER BY language ASC, name ASC`
  ).all();
  return c.json({ ok: true, programs: results });
});

publicRegisterRoutes.post('/apply', async (c) => {
  const ipHash = await getClientIpHash(c);
  if (!(await checkRateLimit(c.env.DB, `apply:${ipHash}`, 8, 600))) {
    return c.json({ ok: false, error: 'Çok fazla başvuru gönderildi. Lütfen birkaç dakika sonra tekrar deneyin.' }, 429);
  }

  const schema = z.object({
    student_first_name: z.string().trim().min(2, 'Öğrenci adı zorunludur.'),
    student_last_name: z.string().trim().min(2, 'Öğrenci soyadı zorunludur.'),
    student_tc_no: z.string().optional().nullable(),
    student_birth_date: z.string().optional().nullable(),
    student_school: z.string().optional().nullable(),
    student_grade: z.string().optional().nullable(),
    parent_full_name: z.string().trim().min(3, 'Veli adı soyadı zorunludur.'),
    parent_tc_no: z.string().optional().nullable(),
    parent_phone: z.string().trim().min(10, 'Geçerli bir veli telefon numarası girin.'),
    parent_email: z.string().trim().email('Geçerli e-posta girin.').optional().or(z.literal('')).nullable(),
    parent_relation: z.string().optional().nullable(),
    parent_address: z.string().optional().nullable(),
    selected_language: z.enum(['İngilizce', 'Fransızca']).default('İngilizce'),
    selected_program_id: z.string().min(1, 'Eğitim programı seçimi zorunludur.'),
    preferred_schedule: z.string().optional().nullable(),
    level_note: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
    kvkk_approved: z.literal(true, { errorMap: () => ({ message: 'KVKK aydınlatma metnini onaylamanız gerekmektedir.' }) })
  });

  const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Lütfen zorunlu alanları doldurun.' }, 400);
  }

  const d = parsed.data;
  const stc = validateTcNoFormat(d.student_tc_no);
  if (!stc.valid) return c.json({ ok: false, error: `Öğrenci ${stc.reason}` }, 400);
  const ptc = validateTcNoFormat(d.parent_tc_no);
  if (!ptc.valid) return c.json({ ok: false, error: `Veli ${ptc.reason}` }, 400);

  const id = randomId('app');
  const appNo = await generateApplicationNo(c.env.DB);

  await c.env.DB.prepare(
    `INSERT INTO applications (
      id, application_no, student_first_name, student_last_name, student_tc_no, student_birth_date,
      student_school, student_grade, parent_full_name, parent_tc_no, parent_phone, parent_email,
      parent_relation, parent_address, selected_language, selected_program_id,
      preferred_schedule, level_note, notes, kvkk_approved, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'PENDING')`
  )
    .bind(
      id,
      appNo,
      d.student_first_name,
      d.student_last_name,
      stc.cleaned,
      normalizeDateISO(d.student_birth_date),
      d.student_school || null,
      d.student_grade || null,
      d.parent_full_name,
      ptc.cleaned,
      normalizePhone(d.parent_phone) || d.parent_phone,
      d.parent_email || null,
      d.parent_relation || 'Veli',
      d.parent_address || null,
      d.selected_language,
      d.selected_program_id,
      d.preferred_schedule || null,
      d.level_note || null,
      d.notes || null
    )
    .run();

  await writeAuditLog(c.env.DB, {
    action: 'PUBLIC_APPLICATION_CREATED',
    entityType: 'APPLICATION',
    entityId: id,
    summary: `Yeni online kayıt başvurusu alındı: ${appNo} (${d.student_first_name} ${d.student_last_name})`
  });

  return c.json({ ok: true, application_no: appNo, id });
});

// ADMIN BAŞVURU YÖNETİMİ
adminApplicationRoutes.get('/', async (c) => {
  const status = c.req.query('status') || '';
  const sql = `
    SELECT a.*, pr.name AS program_name, s.student_no AS converted_student_no
    FROM applications a
    LEFT JOIN programs pr ON pr.id = a.selected_program_id
    LEFT JOIN students s ON s.id = a.converted_student_id
    ${status ? 'WHERE a.status = ?' : ''}
    ORDER BY a.created_at DESC
  `;
  const stmt = status ? c.env.DB.prepare(sql).bind(status) : c.env.DB.prepare(sql);
  const { results } = await stmt.all();
  return c.json({ ok: true, applications: results });
});

adminApplicationRoutes.put('/:id/status', async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!['PENDING', 'REVIEWING', 'APPROVED', 'REJECTED'].includes(body.status)) {
    return c.json({ ok: false, error: 'Geçersiz başvuru durumu.' }, 400);
  }
  await c.env.DB.prepare(
    `UPDATE applications SET status = ?, admin_note = coalesce(?, admin_note), reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`
  )
    .bind(body.status, body.admin_note ?? null, actor.id, id)
    .run();
  return c.json({ ok: true });
});

// ONLINE BAŞVURUYU AYNI ÖĞRENCİ VERİTABANINDA KESİN KAYDA DÖNÜŞTÜRME
adminApplicationRoutes.post('/:id/convert', async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  const app = await c.env.DB.prepare('SELECT * FROM applications WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!app) return c.json({ ok: false, error: 'Başvuru bulunamadı.' }, 404);
  if (app.converted_student_id) {
    return c.json({ ok: false, error: 'Bu başvuru zaten kesin öğrenci kaydına dönüştürülmüş.' }, 409);
  }

  const tcHash = app.student_tc_no ? await sha256Hex(`tc:${app.student_tc_no}`) : null;
  if (tcHash) {
    const dup = await c.env.DB.prepare('SELECT student_no, first_name, last_name FROM students WHERE tc_no_hash = ? AND deleted_at IS NULL LIMIT 1')
      .bind(tcHash)
      .first<{ student_no: string; first_name: string; last_name: string }>();
    if (dup) {
      return c.json({ ok: false, error: `Bu T.C. Kimlik No ile kayıtlı öğrenci zaten var: ${dup.first_name} ${dup.last_name} (${dup.student_no})` }, 409);
    }
  }

  const studentId = randomId('stu');
  const studentNo = await generateNextStudentNo(c.env.DB);
  const currentPeriod =
    (await c.env.DB.prepare('SELECT id FROM academic_periods WHERE is_current = 1 LIMIT 1').first<{ id: string }>())?.id ||
    'per-2026-2027';
  const today = new Date().toISOString().slice(0, 10);

  // Veli telefon/eposta eşleşmesi kontrolü
  let parentRow: { id: string } | null = null;
  if (app.parent_phone) {
    parentRow = await c.env.DB.prepare('SELECT id FROM parents WHERE phone = ? AND deleted_at IS NULL LIMIT 1')
      .bind(app.parent_phone)
      .first<{ id: string }>();
  }
  const parentId = parentRow?.id || randomId('par');
  const stmts: D1PreparedStatement[] = [];

  if (!parentRow) {
    const pTcHash = app.parent_tc_no ? await sha256Hex(`tc:${app.parent_tc_no}`) : null;
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO parents (id, full_name, tc_no, tc_no_hash, phone, email, address, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        parentId,
        app.parent_full_name,
        app.parent_tc_no || null,
        pTcHash,
        app.parent_phone,
        app.parent_email || null,
        app.parent_address || null,
        actor.id
      )
    );
  }

  stmts.push(
    c.env.DB.prepare(
      `INSERT INTO students (
        id, student_no, tc_no, tc_no_hash, first_name, last_name, birth_date,
        school_name, school_grade, first_enrollment_date, current_period_id,
        language, current_level, current_program_id, current_class_id,
        registration_type, status, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW', 'ACTIVE', ?, ?)`
    ).bind(
      studentId,
      studentNo,
      app.student_tc_no || null,
      tcHash,
      app.student_first_name,
      app.student_last_name,
      app.student_birth_date || null,
      app.student_school || null,
      app.student_grade || null,
      today,
      currentPeriod,
      app.selected_language || 'İngilizce',
      body.current_level || app.level_note || null,
      body.program_id || app.selected_program_id || null,
      body.class_id || null,
      app.notes || null,
      actor.id
    ),
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO parent_student_relationships (id, parent_id, student_id, relation_type, is_primary, is_financial_responsible)
       VALUES (?, ?, ?, ?, 1, 1)`
    ).bind(randomId('psr'), parentId, studentId, app.parent_relation || 'Veli'),
    c.env.DB.prepare(
      `INSERT INTO enrollments (id, student_id, period_id, program_id, class_id, level, registration_type, is_historical, enrolled_at, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, 'NEW', 0, ?, 'ACTIVE', ?)`
    ).bind(
      randomId('enr'),
      studentId,
      currentPeriod,
      body.program_id || app.selected_program_id || null,
      body.class_id || null,
      body.current_level || null,
      today,
      actor.id
    ),
    c.env.DB.prepare(
      `UPDATE applications SET status = 'CONVERTED', converted_student_id = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`
    ).bind(studentId, actor.id, id)
  );

  if (body.class_id) {
    stmts.push(
      c.env.DB.prepare(`INSERT OR IGNORE INTO class_students (id, class_id, student_id, joined_at, is_active) VALUES (?, ?, ?, ?, 1)`)
        .bind(randomId('cls_st'), body.class_id, studentId, today)
    );
  }

  await c.env.DB.batch(stmts);

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CONVERT_APPLICATION',
    entityType: 'APPLICATION',
    entityId: id,
    studentId,
    summary: `${app.application_no} online başvurusu kesin öğrenci kaydına (${studentNo}) dönüştürüldü.`
  });

  return c.json({ ok: true, student_id: studentId, student_no: studentNo });
});
