import { Hono } from 'hono';
import { normalizeDateISO, tlToKurus } from '../../shared/constants';
import { AppContext } from '../types';
import { randomId } from '../utils/crypto';
import { requireAdmin, requireAuth, writeAuditLog } from '../utils/security';

export const academicRoutes = new Hono<AppContext>();
academicRoutes.use('*', requireAuth, requireAdmin);

// 1. DÖNEMLER VE EĞİTİM PROGRAMLARI
academicRoutes.get('/periods', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM academic_periods ORDER BY start_date DESC').all();
  return c.json({ ok: true, periods: results });
});

academicRoutes.post('/periods', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  if (!body.name?.trim()) return c.json({ ok: false, error: 'Dönem adı zorunludur.' }, 400);
  const id = randomId('per');
  if (body.is_current) {
    await c.env.DB.prepare('UPDATE academic_periods SET is_current = 0').run();
  }
  await c.env.DB.prepare(
    `INSERT INTO academic_periods (id, name, start_date, end_date, is_current) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.name.trim(),
      normalizeDateISO(body.start_date) || '2026-09-07',
      normalizeDateISO(body.end_date) || '2027-06-25',
      body.is_current ? 1 : 0
    )
    .run();
  return c.json({ ok: true, id });
});

academicRoutes.get('/programs', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT pr.*,
            (SELECT COUNT(*) FROM students s WHERE s.current_program_id = pr.id AND s.deleted_at IS NULL AND s.status = 'ACTIVE') AS active_student_count,
            (SELECT COUNT(*) FROM classes cl WHERE cl.program_id = pr.id AND cl.status = 'ACTIVE') AS active_class_count
     FROM programs pr
     ORDER BY pr.language ASC, pr.name ASC`
  ).all();
  return c.json({ ok: true, programs: results });
});

academicRoutes.post('/programs', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!body.name?.trim()) return c.json({ ok: false, error: 'Program adı zorunludur.' }, 400);
  const id = randomId('prg');
  const code = (body.code?.trim() || `PRG-${Date.now().toString().slice(-4)}`).toUpperCase();
  await c.env.DB.prepare(
    `INSERT INTO programs (id, code, name, language, level, age_range, duration_text, total_hours, schedule_info, default_fee_kurus, book_fee_kurus, quota, description, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  )
    .bind(
      id,
      code,
      body.name.trim(),
      body.language === 'Fransızca' ? 'Fransızca' : 'İngilizce',
      body.level?.trim() || 'A1 - C1',
      body.age_range?.trim() || null,
      body.duration_text?.trim() || null,
      Number(body.total_hours || 72),
      body.schedule_info?.trim() || null,
      tlToKurus(body.default_fee_tl),
      tlToKurus(body.book_fee_tl),
      Number(body.quota || 8),
      body.description?.trim() || null
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_PROGRAM',
    entityType: 'PROGRAM',
    entityId: id,
    summary: `Eğitim programı oluşturuldu: ${body.name.trim()}`
  });
  return c.json({ ok: true, id });
});

academicRoutes.put('/programs/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare(
    `UPDATE programs SET
      name = coalesce(?, name), language = coalesce(?, language), level = coalesce(?, level),
      age_range = ?, duration_text = ?, total_hours = coalesce(?, total_hours),
      schedule_info = ?, default_fee_kurus = ?, book_fee_kurus = ?, quota = coalesce(?, quota),
      description = ?, is_active = coalesce(?, is_active), updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      body.name?.trim() || null,
      body.language || null,
      body.level || null,
      body.age_range ?? null,
      body.duration_text ?? null,
      body.total_hours ? Number(body.total_hours) : null,
      body.schedule_info ?? null,
      tlToKurus(body.default_fee_tl),
      tlToKurus(body.book_fee_tl),
      body.quota ? Number(body.quota) : null,
      body.description ?? null,
      body.is_active !== undefined ? (body.is_active ? 1 : 0) : null,
      id
    )
    .run();
  return c.json({ ok: true });
});

// 2. SINIFLAR VE GRUPLAR (Öğretmen kullanıcı hesabı yoktur; sadece metin etiketi)
academicRoutes.get('/classes', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT cl.*, pr.name AS program_name, pr.language, ap.name AS period_name,
            (SELECT COUNT(*) FROM students s WHERE s.current_class_id = cl.id AND s.deleted_at IS NULL AND s.status = 'ACTIVE') AS enrolled_count
     FROM classes cl
     JOIN programs pr ON pr.id = cl.program_id
     LEFT JOIN academic_periods ap ON ap.id = cl.period_id
     ORDER BY cl.status ASC, cl.name ASC`
  ).all();
  return c.json({ ok: true, classes: results });
});

academicRoutes.get('/classes/:id/students', async (c) => {
  const id = c.req.param('id');
  const { results } = await c.env.DB.prepare(
    `SELECT s.id, s.student_no, s.first_name, s.last_name, s.current_level, s.status
     FROM students s
     WHERE s.current_class_id = ? AND s.deleted_at IS NULL
     ORDER BY s.first_name ASC`
  )
    .bind(id)
    .all();
  return c.json({ ok: true, students: results });
});

academicRoutes.post('/classes', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!body.name?.trim() || !body.program_id) {
    return c.json({ ok: false, error: 'Sınıf adı ve eğitim programı zorunludur.' }, 400);
  }
  const id = randomId('cls');
  const code = (body.code?.trim() || `SNF-${Date.now().toString().slice(-5)}`).toUpperCase();
  const currentPeriod =
    body.period_id ||
    (await c.env.DB.prepare('SELECT id FROM academic_periods WHERE is_current = 1 LIMIT 1').first<{ id: string }>())?.id ||
    'per-2026-2027';

  await c.env.DB.prepare(
    `INSERT INTO classes (id, code, name, program_id, period_id, level, instructor_label, quota, schedule_text, room_name, start_date, end_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      code,
      body.name.trim(),
      body.program_id,
      currentPeriod,
      body.level?.trim() || null,
      body.instructor_label?.trim() || null,
      Number(body.quota || 8),
      body.schedule_text?.trim() || null,
      body.room_name?.trim() || null,
      normalizeDateISO(body.start_date),
      normalizeDateISO(body.end_date),
      body.status || 'ACTIVE'
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_CLASS',
    entityType: 'CLASS',
    entityId: id,
    summary: `Sınıf/grup oluşturuldu: ${body.name.trim()}`
  });
  return c.json({ ok: true, id });
});

academicRoutes.put('/classes/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare(
    `UPDATE classes SET
      name = coalesce(?, name), program_id = coalesce(?, program_id), level = ?,
      instructor_label = ?, quota = coalesce(?, quota), schedule_text = ?, room_name = ?,
      start_date = ?, end_date = ?, status = coalesce(?, status), updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      body.name?.trim() || null,
      body.program_id || null,
      body.level ?? null,
      body.instructor_label ?? null,
      body.quota ? Number(body.quota) : null,
      body.schedule_text ?? null,
      body.room_name ?? null,
      normalizeDateISO(body.start_date),
      normalizeDateISO(body.end_date),
      body.status || null,
      id
    )
    .run();
  return c.json({ ok: true });
});

academicRoutes.post('/classes/:id/students', async (c) => {
  const classId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  if (!body.student_id) return c.json({ ok: false, error: 'Öğrenci seçiniz.' }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE students SET current_class_id = ?, updated_at = datetime('now') WHERE id = ?`).bind(classId, body.student_id),
    c.env.DB.prepare(`INSERT INTO class_students (id, class_id, student_id, joined_at, is_active) VALUES (?, ?, ?, date('now'), 1) ON CONFLICT(class_id, student_id) DO UPDATE SET is_active = 1, left_at = NULL`).bind(randomId('cls_st'), classId, body.student_id)
  ]);
  return c.json({ ok: true });
});

academicRoutes.delete('/classes/:id/students/:studentId', async (c) => {
  const classId = c.req.param('id');
  const studentId = c.req.param('studentId');
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE students SET current_class_id = NULL, updated_at = datetime('now') WHERE id = ? AND current_class_id = ?`).bind(studentId, classId),
    c.env.DB.prepare(`UPDATE class_students SET is_active = 0, left_at = date('now') WHERE class_id = ? AND student_id = ?`).bind(classId, studentId)
  ]);
  return c.json({ ok: true });
});

// 3. DEVAM TAKİBİ (Tekli veya sınıf bazlı toplu yoklama)
academicRoutes.get('/attendance', async (c) => {
  const classId = c.req.query('class_id') || '';
  const date = c.req.query('lesson_date') || '';
  const where: string[] = ['s.deleted_at IS NULL'];
  const binds: unknown[] = [];
  if (classId) {
    where.push('a.class_id = ?');
    binds.push(classId);
  }
  if (date) {
    where.push('a.lesson_date = ?');
    binds.push(date);
  }
  const { results } = await c.env.DB.prepare(
    `SELECT a.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name, cl.name AS class_name
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     LEFT JOIN classes cl ON cl.id = a.class_id
     WHERE ${where.join(' AND ')}
     ORDER BY a.lesson_date DESC, a.created_at DESC LIMIT 250`
  )
    .bind(...binds)
    .all();
  return c.json({ ok: true, records: results });
});

academicRoutes.post('/attendance', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const lessonDate = normalizeDateISO(body.lesson_date) || new Date().toISOString().slice(0, 10);
  const lessonTime = body.lesson_time?.trim() || '10:00';
  const classId = body.class_id || null;

  const entries: Array<{ student_id: string; status: string; note?: string }> = Array.isArray(body.entries)
    ? body.entries
    : body.student_id
      ? [{ student_id: body.student_id, status: body.status || 'PRESENT', note: body.note }]
      : [];

  if (!entries.length) return c.json({ ok: false, error: 'En az bir öğrenci yoklama kaydı gönderilmelidir.' }, 400);

  const stmts: D1PreparedStatement[] = [];
  for (const e of entries) {
    const st = ['PRESENT', 'ABSENT', 'PERMITTED', 'EXCUSED'].includes(e.status) ? e.status : 'PRESENT';
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO attendance (id, student_id, class_id, lesson_date, lesson_time, status, is_historical, note, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        randomId('att'),
        e.student_id,
        classId,
        lessonDate,
        lessonTime,
        st,
        body.is_historical ? 1 : 0,
        e.note?.trim() || null,
        actor.id
      )
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true, count: stmts.length });
});

// 4. EĞİTİM GELİŞİM RAPORLARI (7 beceri + genel seviye + geçmiş grafik verisi)
academicRoutes.get('/progress', async (c) => {
  const studentId = c.req.query('student_id') || '';
  const sql = `
    SELECT prg.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name, cl.name AS class_name
    FROM progress_reports prg
    JOIN students s ON s.id = prg.student_id
    LEFT JOIN classes cl ON cl.id = prg.class_id
    WHERE s.deleted_at IS NULL ${studentId ? 'AND prg.student_id = ?' : ''}
    ORDER BY prg.report_date DESC, prg.created_at DESC LIMIT 200
  `;
  const stmt = studentId ? c.env.DB.prepare(sql).bind(studentId) : c.env.DB.prepare(sql);
  const { results } = await stmt.all();
  return c.json({ ok: true, reports: results });
});

academicRoutes.post('/progress', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!body.student_id || !body.overall_level?.trim()) {
    return c.json({ ok: false, error: 'Öğrenci seçimi ve genel seviye zorunludur.' }, 400);
  }
  const clamp = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v ?? 80))));
  const listening = clamp(body.listening_score);
  const speaking = clamp(body.speaking_score);
  const reading = clamp(body.reading_score);
  const writing = clamp(body.writing_score);
  const grammar = clamp(body.grammar_score);
  const vocab = clamp(body.vocabulary_score);
  const general = body.general_score !== undefined && body.general_score !== ''
    ? clamp(body.general_score)
    : Math.round((listening + speaking + reading + writing + grammar + vocab) / 6);

  const id = randomId('prg_r');
  await c.env.DB.prepare(
    `INSERT INTO progress_reports (
      id, student_id, class_id, report_date, overall_level, general_score,
      listening_score, speaking_score, reading_score, writing_score, grammar_score, vocabulary_score,
      general_evaluation, comment, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.student_id,
      body.class_id || null,
      normalizeDateISO(body.report_date) || new Date().toISOString().slice(0, 10),
      body.overall_level.trim(),
      general,
      listening,
      speaking,
      reading,
      writing,
      grammar,
      vocab,
      body.general_evaluation?.trim() || null,
      body.comment?.trim() || null,
      actor.id
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_PROGRESS_REPORT',
    entityType: 'PROGRESS_REPORT',
    entityId: id,
    studentId: body.student_id,
    summary: `Öğrenci gelişim raporu (${body.overall_level.trim()}, Ort: ${general}) kaydedildi.`
  });
  return c.json({ ok: true, id });
});

// 5. DUYURULAR
academicRoutes.get('/announcements', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT a.*, u.full_name AS author_name FROM announcements a
     LEFT JOIN users u ON u.id = a.created_by
     ORDER BY a.is_pinned DESC, a.published_at DESC`
  ).all();
  return c.json({ ok: true, announcements: results });
});

academicRoutes.post('/announcements', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!body.title?.trim() || !body.content?.trim()) {
    return c.json({ ok: false, error: 'Duyuru başlığı ve içeriği zorunludur.' }, 400);
  }
  const id = randomId('ann');
  await c.env.DB.prepare(
    `INSERT INTO announcements (id, title, content, category, target_scope, target_id, is_pinned, is_published, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
  )
    .bind(
      id,
      body.title.trim(),
      body.content.trim(),
      body.category || 'GENEL',
      ['ALL', 'PROGRAM', 'CLASS', 'STUDENT'].includes(body.target_scope) ? body.target_scope : 'ALL',
      body.target_id || null,
      body.is_pinned ? 1 : 0,
      actor.id
    )
    .run();
  return c.json({ ok: true, id });
});

academicRoutes.delete('/announcements/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM announcements WHERE id = ?').bind(c.req.param('id')).run();
  return c.json({ ok: true });
});
