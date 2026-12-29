import { Hono } from 'hono';
import { maskTcNo } from '../../shared/constants';
import { AppContext } from '../types';
import { requireAuth, requireParent, writeAuditLog } from '../utils/security';

export const parentPortalRoutes = new Hono<AppContext>();
parentPortalRoutes.use('*', requireAuth, requireParent);

async function verifyParentOwnsStudent(db: D1Database, parentId: string | null, studentId: string): Promise<boolean> {
  if (!parentId || !studentId) return false;
  const rel = await db
    .prepare(
      `SELECT psr.id FROM parent_student_relationships psr
       JOIN students s ON s.id = psr.student_id
       WHERE psr.parent_id = ? AND psr.student_id = ? AND s.deleted_at IS NULL LIMIT 1`
    )
    .bind(parentId, studentId)
    .first();
  return Boolean(rel);
}

parentPortalRoutes.get('/overview', async (c) => {
  const parentId = c.get('parentId');
  const user = c.get('user');

  if (!parentId) {
    return c.json({
      ok: true,
      parent_profile: null,
      children: [],
      selected_student: null
    });
  }

  const parentProfile = await c.env.DB.prepare(
    'SELECT id, full_name, phone, email, address FROM parents WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(parentId)
    .first();

  const { results: children } = await c.env.DB.prepare(
    `SELECT s.id, s.student_no, s.first_name, s.last_name, s.tc_no, s.birth_date,
            s.school_name, s.school_grade, s.language, s.current_level, s.status,
            s.first_enrollment_date, s.enrollment_end_date, s.current_program_id, s.current_class_id,
            pr.name AS program_name, pr.schedule_info AS program_schedule,
            cl.name AS class_name, cl.schedule_text AS class_schedule, cl.room_name,
            ap.name AS period_name, psr.relation_type
     FROM parent_student_relationships psr
     JOIN students s ON s.id = psr.student_id
     LEFT JOIN programs pr ON pr.id = s.current_program_id
     LEFT JOIN classes cl ON cl.id = s.current_class_id
     LEFT JOIN academic_periods ap ON ap.id = s.current_period_id
     WHERE psr.parent_id = ? AND s.deleted_at IS NULL
     ORDER BY s.first_name ASC`
  )
    .bind(parentId)
    .all<Record<string, unknown>>();

  const safeChildren: Array<Record<string, unknown>> = children.map((ch) => ({
    ...ch,
    tc_no: undefined,
    tc_no_masked: maskTcNo(ch.tc_no as string | null)
  }));

  if (safeChildren.length === 0) {
    return c.json({
      ok: true,
      parent_profile: parentProfile,
      children: [],
      selected_student: null
    });
  }

  const requestedId = c.req.query('student_id') || '';
  if (requestedId) {
    const allowed = await verifyParentOwnsStudent(c.env.DB, parentId, requestedId);
    if (!allowed) {
      return c.json({ ok: false, error: 'Bu öğrencinin verilerine erişim yetkiniz bulunmamaktadır.' }, 403);
    }
  }

  const activeChild = (requestedId ? safeChildren.find((x) => x.id === requestedId) : safeChildren[0]) || safeChildren[0];
  const sid = String(activeChild.id);

  const [plansRes, installmentsRes, paymentsRes, openingRes, attendanceRes, progressRes, contractsRes, docsRes, announcementsRes] =
    await Promise.all([
      c.env.DB.prepare(
        `SELECT pp.*, pr.name AS program_name FROM payment_plans pp
         LEFT JOIN programs pr ON pr.id = pp.program_id
         WHERE pp.student_id = ? AND pp.status != 'CANCELLED' ORDER BY pp.created_at DESC`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT * FROM installments WHERE student_id = ? AND status != 'CANCELLED' ORDER BY due_date ASC, installment_no ASC`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT id, receipt_no, payment_date, amount_kurus, payment_method, is_historical, description
         FROM payments WHERE student_id = ? AND record_status = 'VALID' ORDER BY payment_date DESC`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT id, period_label, amount_kurus, paid_kurus, effective_date, description
         FROM opening_balances WHERE student_id = ? AND is_active = 1`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT a.id, a.lesson_date, a.lesson_time, a.status, a.note, cl.name AS class_name
         FROM attendance a LEFT JOIN classes cl ON cl.id = a.class_id
         WHERE a.student_id = ? ORDER BY a.lesson_date DESC LIMIT 120`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT id, report_date, overall_level, general_score, listening_score, speaking_score,
                reading_score, writing_score, grammar_score, vocabulary_score, general_evaluation, comment
         FROM progress_reports WHERE student_id = ? ORDER BY report_date ASC`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT ct.id, ct.contract_no, ct.document_id, ct.signature_mode, ct.digital_confirmed_at, ct.wet_signed_at, ct.created_at,
                cv.version_code, cv.title AS version_title
         FROM contracts ct JOIN contract_versions cv ON cv.id = ct.version_id
         WHERE ct.student_id = ? AND ct.status = 'ACTIVE' ORDER BY ct.created_at DESC`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT id, doc_type, title, filename, mime_type, size_bytes, created_at
         FROM student_documents WHERE student_id = ? AND is_parent_visible = 1 ORDER BY created_at DESC`
      )
        .bind(sid)
        .all(),
      c.env.DB.prepare(
        `SELECT id, title, content, category, is_pinned, published_at
         FROM announcements
         WHERE is_published = 1
           AND (
             target_scope = 'ALL'
             OR (target_scope = 'PROGRAM' AND target_id = ?)
             OR (target_scope = 'CLASS' AND target_id = ?)
             OR (target_scope = 'STUDENT' AND target_id = ?)
           )
         ORDER BY is_pinned DESC, published_at DESC LIMIT 30`
      )
        .bind(activeChild.current_program_id || '', activeChild.current_class_id || '', sid)
        .all()
    ]);

  const plansNet = (plansRes.results as Array<Record<string, unknown>>).reduce((a, p) => a + Number(p.net_total_kurus || 0), 0);
  const openingNet = (openingRes.results as Array<Record<string, unknown>>).reduce((a, o) => a + Number(o.amount_kurus || 0), 0);
  const paidNet = (paymentsRes.results as Array<Record<string, unknown>>).reduce((a, p) => a + Number(p.amount_kurus || 0), 0);
  const remainingDebt = Math.max(0, plansNet + openingNet - paidNet);

  const upcomingInstallments = (installmentsRes.results as Array<Record<string, unknown>>).filter(
    (ins) => ins.status === 'PENDING' || ins.status === 'PARTIAL'
  );

  const attList = attendanceRes.results as Array<Record<string, unknown>>;
  const attTotal = attList.length;
  const attPresent = attList.filter((a) => a.status === 'PRESENT').length;
  const attRate = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : null;

  return c.json({
    ok: true,
    user_name: user.full_name,
    parent_profile: parentProfile,
    children: safeChildren,
    selected_student: activeChild,
    finance: {
      plans: plansRes.results,
      installments: installmentsRes.results,
      upcoming_installments: upcomingInstallments,
      payments: paymentsRes.results,
      opening_balances: openingRes.results,
      summary: {
        total_obligation_kurus: plansNet + openingNet,
        paid_total_kurus: paidNet,
        remaining_debt_kurus: remainingDebt
      }
    },
    attendance: {
      records: attList,
      total_lessons: attTotal,
      present_count: attPresent,
      rate_percent: attRate
    },
    progress_reports: progressRes.results,
    contracts: contractsRes.results,
    documents: docsRes.results,
    announcements: announcementsRes.results
  });
});

// Veli Portalı Dijital Ön Onayı (Hukuken geçerli ıslak imzadan ayrı tutulur)
parentPortalRoutes.post('/contracts/:contractId/digital-confirm', async (c) => {
  const contractId = c.req.param('contractId');
  const parentId = c.get('parentId');
  const user = c.get('user');

  const contract = await c.env.DB.prepare('SELECT id, student_id, contract_no, signature_mode FROM contracts WHERE id = ?')
    .bind(contractId)
    .first<{ id: string; student_id: string; contract_no: string; signature_mode: string }>();
  if (!contract) return c.json({ ok: false, error: 'Sözleşme bulunamadı.' }, 404);

  const allowed = await verifyParentOwnsStudent(c.env.DB, parentId, contract.student_id);
  if (!allowed) return c.json({ ok: false, error: 'Bu sözleşme üzerinde işlem yetkiniz yok.' }, 403);

  const nextMode = contract.signature_mode === 'WET_SIGNATURE_COMPLETED' ? 'WET_SIGNATURE_COMPLETED' : 'DIGITAL_PRE_APPROVAL';
  await c.env.DB.prepare(
    `UPDATE contracts SET signature_mode = ?, digital_confirmed_at = datetime('now'), digital_confirmed_by_user_id = ? WHERE id = ?`
  )
    .bind(nextMode, user.id, contractId)
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: user.id,
    actorRole: 'PARENT',
    action: 'PARENT_DIGITAL_PRE_APPROVAL',
    entityType: 'CONTRACT',
    entityId: contractId,
    studentId: contract.student_id,
    summary: `Veli portalı üzerinden ${contract.contract_no} sözleşmesi için dijital ön onay verildi (ıslak imza ayrıdır).`
  });

  return c.json({ ok: true });
});
