import { Hono } from 'hono';
import { z } from 'zod';
import { maskTcNo, normalizeDateISO, normalizePhone, tlToKurus, validateTcNoFormat } from '../../shared/constants';
import { AppContext } from '../types';
import { hashPassword, randomId, randomToken, sha256Hex } from '../utils/crypto';
import { requireAdmin, requireAuth, writeAuditLog } from '../utils/security';

export const studentRoutes = new Hono<AppContext>();
studentRoutes.use('*', requireAuth, requireAdmin);

export async function generateNextStudentNo(db: D1Database): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `WLA-${year}-`;
  const row = await db
    .prepare(`SELECT student_no FROM students WHERE student_no LIKE ? ORDER BY student_no DESC LIMIT 1`)
    .bind(`${prefix}%`)
    .first<{ student_no: string }>();
  let nextNum = 1;
  if (row?.student_no) {
    const tail = parseInt(row.student_no.slice(prefix.length), 10);
    if (Number.isFinite(tail)) nextNum = tail + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export async function createInstallmentsForPlan(
  db: D1Database,
  params: {
    planId: string;
    studentId: string;
    netTotalKurus: number;
    downPaymentKurus: number;
    installmentCount: number;
    firstDueDate: string;
    initialPaidKurus?: number;
  }
): Promise<D1PreparedStatement[]> {
  const stmts: D1PreparedStatement[] = [];
  let remainingToAllocate = Math.max(0, params.initialPaidKurus ?? 0);

  if (params.downPaymentKurus > 0) {
    const paid = Math.min(params.downPaymentKurus, remainingToAllocate);
    remainingToAllocate -= paid;
    const status = paid >= params.downPaymentKurus ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING';
    stmts.push(
      db
        .prepare(
          `INSERT INTO installments (id, payment_plan_id, student_id, installment_no, label, due_date, amount_kurus, paid_kurus, status)
           VALUES (?, ?, ?, 0, 'Peşinat', ?, ?, ?, ?)`
        )
        .bind(randomId('ins'), params.planId, params.studentId, params.firstDueDate, params.downPaymentKurus, paid, status)
    );
  }

  const count = Math.max(1, params.installmentCount || 1);
  const restTotal = Math.max(0, params.netTotalKurus - params.downPaymentKurus);
  if (restTotal > 0) {
    const baseAmt = Math.floor(restTotal / count);
    const remainder = restTotal - baseAmt * count;
    const baseDate = new Date(params.firstDueDate + 'T00:00:00Z');

    for (let i = 1; i <= count; i++) {
      const amt = i === count ? baseAmt + remainder : baseAmt;
      const d = new Date(baseDate);
      if (params.downPaymentKurus > 0) d.setUTCMonth(d.getUTCMonth() + i);
      else d.setUTCMonth(d.getUTCMonth() + (i - 1));
      const dueStr = d.toISOString().slice(0, 10);
      const paid = Math.min(amt, remainingToAllocate);
      remainingToAllocate -= paid;
      const status = paid >= amt ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING';
      stmts.push(
        db
          .prepare(
            `INSERT INTO installments (id, payment_plan_id, student_id, installment_no, label, due_date, amount_kurus, paid_kurus, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(randomId('ins'), params.planId, params.studentId, i, `${i}. Taksit`, dueStr, amt, paid, status)
      );
    }
  }
  return stmts;
}

// 1. ÖĞRENCİ LİSTESİ & KAPSAMLI FİLTRELEME
studentRoutes.get('/', async (c) => {
  const q = (c.req.query('q') || '').trim().toLowerCase();
  const programId = c.req.query('program_id') || '';
  const level = c.req.query('level') || '';
  const classId = c.req.query('class_id') || '';
  const status = c.req.query('status') || '';
  const regType = c.req.query('registration_type') || '';
  const payStatus = c.req.query('payment_status') || '';
  const dateFrom = c.req.query('date_from') || '';
  const dateTo = c.req.query('date_to') || '';

  const where: string[] = ['s.deleted_at IS NULL'];
  const binds: unknown[] = [];

  if (programId) {
    where.push('s.current_program_id = ?');
    binds.push(programId);
  }
  if (level) {
    where.push('s.current_level = ?');
    binds.push(level);
  }
  if (classId) {
    where.push('s.current_class_id = ?');
    binds.push(classId);
  }
  if (status) {
    where.push('s.status = ?');
    binds.push(status);
  }
  if (regType) {
    where.push('s.registration_type = ?');
    binds.push(regType);
  }
  if (dateFrom) {
    where.push('coalesce(s.first_enrollment_date, substr(s.created_at,1,10)) >= ?');
    binds.push(dateFrom);
  }
  if (dateTo) {
    where.push('coalesce(s.first_enrollment_date, substr(s.created_at,1,10)) <= ?');
    binds.push(dateTo);
  }

  const today = new Date().toISOString().slice(0, 10);
  const sql = `
    SELECT
      s.id, s.student_no, s.tc_no, s.first_name, s.last_name, s.birth_date,
      s.school_name, s.school_grade, s.student_phone, s.first_enrollment_date, s.enrollment_end_date,
      s.language, s.current_level, s.current_program_id, s.current_class_id,
      s.registration_type, s.status, s.created_at,
      pr.name AS program_name,
      cl.name AS class_name,
      ap.name AS period_name,
      (SELECT p.full_name FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id
       WHERE psr.student_id = s.id AND p.deleted_at IS NULL ORDER BY psr.is_primary DESC LIMIT 1) AS parent_name,
      (SELECT p.phone FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id
       WHERE psr.student_id = s.id AND p.deleted_at IS NULL ORDER BY psr.is_primary DESC LIMIT 1) AS parent_phone,
      (SELECT CASE WHEN p.user_id IS NOT NULL THEN 1 ELSE 0 END FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id
       WHERE psr.student_id = s.id AND p.deleted_at IS NULL ORDER BY psr.is_primary DESC LIMIT 1) AS has_parent_account,
      COALESCE((SELECT SUM(net_total_kurus) FROM payment_plans pp WHERE pp.student_id = s.id AND pp.status != 'CANCELLED'), 0) AS plans_total_kurus,
      COALESCE((SELECT SUM(amount_kurus) FROM opening_balances ob WHERE ob.student_id = s.id AND ob.is_active = 1), 0) AS opening_debt_kurus,
      COALESCE((SELECT SUM(amount_kurus) FROM payments py WHERE py.student_id = s.id AND py.record_status = 'VALID'), 0) AS paid_total_kurus,
      COALESCE((SELECT COUNT(*) FROM installments ins WHERE ins.student_id = s.id AND ins.status IN ('PENDING','PARTIAL') AND ins.due_date < ?), 0) AS overdue_count
    FROM students s
    LEFT JOIN programs pr ON pr.id = s.current_program_id
    LEFT JOIN classes cl ON cl.id = s.current_class_id
    LEFT JOIN academic_periods ap ON ap.id = s.current_period_id
    WHERE ${where.join(' AND ')}
    ORDER BY s.created_at DESC
  `;

  const { results } = await c.env.DB.prepare(sql).bind(today, ...binds).all<Record<string, unknown>>();

  const mapped = results
    .map((r) => {
      const totalObligation = Number(r.plans_total_kurus || 0) + Number(r.opening_debt_kurus || 0);
      const paid = Number(r.paid_total_kurus || 0);
      const remaining = Math.max(0, totalObligation - paid);
      const overdueCount = Number(r.overdue_count || 0);
      let computedPayStatus: 'NO_PLAN' | 'PAID' | 'OVERDUE' | 'CURRENT' = 'NO_PLAN';
      if (totalObligation === 0 && paid === 0) computedPayStatus = 'NO_PLAN';
      else if (remaining === 0) computedPayStatus = 'PAID';
      else if (overdueCount > 0) computedPayStatus = 'OVERDUE';
      else computedPayStatus = 'CURRENT';

      return {
        id: r.id,
        student_no: r.student_no,
        tc_no_masked: maskTcNo(r.tc_no as string | null),
        first_name: r.first_name,
        last_name: r.last_name,
        full_name: `${r.first_name} ${r.last_name}`,
        birth_date: r.birth_date,
        school_name: r.school_name,
        school_grade: r.school_grade,
        student_phone: r.student_phone,
        first_enrollment_date: r.first_enrollment_date,
        enrollment_end_date: r.enrollment_end_date,
        language: r.language,
        current_level: r.current_level,
        current_program_id: r.current_program_id,
        current_class_id: r.current_class_id,
        program_name: r.program_name,
        class_name: r.class_name,
        period_name: r.period_name,
        parent_name: r.parent_name,
        parent_phone: r.parent_phone,
        has_parent_account: Boolean(r.has_parent_account),
        registration_type: r.registration_type,
        status: r.status,
        total_obligation_kurus: totalObligation,
        paid_total_kurus: paid,
        remaining_debt_kurus: remaining,
        overdue_count: overdueCount,
        payment_status: computedPayStatus,
        created_at: r.created_at
      };
    })
    .filter((item) => {
      if (payStatus && item.payment_status !== payStatus) return false;
      if (!q) return true;
      const hay = [
        item.full_name,
        item.student_no,
        item.parent_name,
        item.parent_phone,
        item.student_phone,
        item.school_name
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

  return c.json({ ok: true, students: mapped });
});

// 2. EN ÖNEMLİ MODÜL: ADMIN OLARAK DOĞRUDAN ÖĞRENCİ EKLEME (Veli hesabı zorunlu değil + geçmiş bilgilerle birlikte)
studentRoutes.post('/', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  const firstName = String(body.first_name || '').trim();
  const lastName = String(body.last_name || '').trim();
  if (!firstName || !lastName) {
    return c.json({ ok: false, error: 'Öğrenci adı ve soyadı zorunludur.' }, 400);
  }

  const tcCheck = validateTcNoFormat(body.tc_no);
  if (!tcCheck.valid) {
    return c.json({ ok: false, error: tcCheck.reason }, 400);
  }

  let tcHash: string | null = null;
  if (tcCheck.cleaned) {
    tcHash = await sha256Hex(`tc:${tcCheck.cleaned}`);
    const dup = await c.env.DB.prepare('SELECT id, student_no, first_name, last_name FROM students WHERE tc_no_hash = ? AND deleted_at IS NULL LIMIT 1')
      .bind(tcHash)
      .first<{ id: string; student_no: string; first_name: string; last_name: string }>();
    if (dup) {
      return c.json(
        {
          ok: false,
          error: `Bu T.C. Kimlik Numarası ile kayıtlı bir öğrenci zaten mevcut: ${dup.first_name} ${dup.last_name} (${dup.student_no}).`
        },
        409
      );
    }
  }

  const studentId = randomId('stu');
  const studentNo = await generateNextStudentNo(c.env.DB);
  const currentPeriod =
    body.current_period_id ||
    (await c.env.DB.prepare('SELECT id FROM academic_periods WHERE is_current = 1 LIMIT 1').first<{ id: string }>())?.id ||
    'per-2026-2027';

  const regType = ['EXISTING', 'NEW', 'PRE_REG', 'RENEWAL'].includes(body.registration_type)
    ? body.registration_type
    : 'EXISTING';
  const status = ['ACTIVE', 'PRE_REG', 'FROZEN', 'GRADUATED', 'LEFT', 'PASSIVE'].includes(body.status)
    ? body.status
    : 'ACTIVE';

  const firstEnrollDate = normalizeDateISO(body.first_enrollment_date);
  const enrollEndDate = normalizeDateISO(body.enrollment_end_date);
  const effectiveEnrollDate = firstEnrollDate || new Date().toISOString().slice(0, 10);
  const birthDate = normalizeDateISO(body.birth_date);
  const stmts: D1PreparedStatement[] = [];

  stmts.push(
    c.env.DB.prepare(
      `INSERT INTO students (
        id, student_no, tc_no, tc_no_hash, first_name, last_name, mother_name, father_name,
        birth_place, birth_date, gender, school_name, school_grade, student_phone,
        first_enrollment_date, enrollment_end_date, current_period_id, language, current_level,
        current_program_id, current_class_id, registration_type, status, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      studentId,
      studentNo,
      tcCheck.cleaned,
      tcHash,
      firstName,
      lastName,
      body.mother_name?.trim() || null,
      body.father_name?.trim() || null,
      body.birth_place?.trim() || null,
      birthDate,
      body.gender || null,
      body.school_name?.trim() || null,
      body.school_grade?.trim() || null,
      normalizePhone(body.student_phone),
      firstEnrollDate,
      enrollEndDate,
      currentPeriod,
      body.language || 'İngilizce',
      body.current_level?.trim() || null,
      body.current_program_id || null,
      body.current_class_id || null,
      regType,
      status,
      body.notes?.trim() || null,
      actor.id
    )
  );

  // Sınıf seçildiyse class_students tablosuna da ata
  if (body.current_class_id) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT OR IGNORE INTO class_students (id, class_id, student_id, joined_at, is_active)
         VALUES (?, ?, ?, ?, 1)`
      ).bind(randomId('cls_st'), body.current_class_id, studentId, effectiveEnrollDate)
    );
  }

  // Güncel dönem enrollment kaydı
  if (body.current_program_id) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO enrollments (id, student_id, period_id, program_id, class_id, level, registration_type, is_historical, enrolled_at, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
      ).bind(
        randomId('enr'),
        studentId,
        currentPeriod,
        body.current_program_id,
        body.current_class_id || null,
        body.current_level?.trim() || null,
        regType,
        effectiveEnrollDate,
        status,
        actor.id
      )
    );
  }

  // VELİ İLİŞKİSİ SEÇENEKLERİ:
  // 'NONE' -> Veli olmadan öğrenciyi kaydet
  // 'EXISTING' -> Mevcut veli kaydını bağla
  // 'NEW_INFO_ONLY' -> Hesap açmadan sadece veli bilgisini kaydet ve bağla
  // 'NEW_WITH_ACCOUNT' -> Veli bilgisini + Veli portal giriş hesabını oluştur ve bağla
  const parentMode: string = body.parent_mode || 'NONE';
  let createdParentInviteToken: string | null = null;
  let linkedParentId: string | null = null;

  if (parentMode === 'EXISTING' && body.existing_parent_id) {
    linkedParentId = String(body.existing_parent_id);
    stmts.push(
      c.env.DB.prepare(
        `INSERT OR IGNORE INTO parent_student_relationships (id, parent_id, student_id, relation_type, is_primary, is_financial_responsible)
         VALUES (?, ?, ?, ?, 1, 1)`
      ).bind(randomId('psr'), linkedParentId, studentId, body.parent_relation || 'Veli')
    );
  } else if ((parentMode === 'NEW_INFO_ONLY' || parentMode === 'NEW_WITH_ACCOUNT') && body.parent_full_name?.trim()) {
    const pTc = validateTcNoFormat(body.parent_tc_no);
    if (!pTc.valid) {
      return c.json({ ok: false, error: `Veli ${pTc.reason}` }, 400);
    }
    const parentEmail = body.parent_email?.trim().toLowerCase() || null;
    let newParentUserId: string | null = null;

    if (parentMode === 'NEW_WITH_ACCOUNT') {
      if (!parentEmail) {
        return c.json({ ok: false, error: 'Veli portalı hesabı açmak için veli e-posta adresi zorunludur.' }, 400);
      }
      const existingUser = await c.env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(parentEmail).first();
      if (existingUser) {
        return c.json({ ok: false, error: 'Bu veli e-posta adresiyle zaten bir kullanıcı hesabı bulunuyor. "Mevcut Veli Seç" seçeneğini kullanabilirsiniz.' }, 409);
      }
      newParentUserId = randomId('usr');
      const initialPass = body.parent_initial_password?.trim() || randomToken(6);
      const pwHash = await hashPassword(initialPass);
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO users (id, email, phone, full_name, password_hash, role, is_active, must_change_password)
           VALUES (?, ?, ?, ?, ?, 'PARENT', 1, ?)`
        ).bind(
          newParentUserId,
          parentEmail,
          normalizePhone(body.parent_phone),
          body.parent_full_name.trim(),
          pwHash,
          body.parent_initial_password ? 0 : 1
        )
      );

      createdParentInviteToken = randomToken(24);
      const tokHash = await sha256Hex(createdParentInviteToken);
      const exp = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString();
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO password_reset_tokens (id, user_id, token_hash, purpose, expires_at)
           VALUES (?, ?, ?, 'INVITE', ?)`
        ).bind(randomId('prt'), newParentUserId, tokHash, exp)
      );
    }

    linkedParentId = randomId('par');
    const pTcHash = pTc.cleaned ? await sha256Hex(`tc:${pTc.cleaned}`) : null;
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO parents (id, user_id, full_name, tc_no, tc_no_hash, phone, email, occupation, birth_place, birth_date, address, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        linkedParentId,
        newParentUserId,
        body.parent_full_name.trim(),
        pTc.cleaned,
        pTcHash,
        normalizePhone(body.parent_phone),
        parentEmail,
        body.parent_occupation?.trim() || null,
        body.parent_birth_place?.trim() || null,
        normalizeDateISO(body.parent_birth_date),
        body.parent_address?.trim() || null,
        actor.id
      )
    );
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO parent_student_relationships (id, parent_id, student_id, relation_type, is_primary, is_financial_responsible)
         VALUES (?, ?, ?, ?, 1, 1)`
      ).bind(randomId('psr'), linkedParentId, studentId, body.parent_relation || 'Veli')
    );
  }

  // MEVCUT ÖĞRENCİNİN GEÇMİŞ EĞİTİM BİLGİLERİ (varsa)
  if (Array.isArray(body.historical_records)) {
    for (const hr of body.historical_records) {
      if (!hr?.title?.trim()) continue;
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO student_history (id, student_id, record_scope, category, period_label, program_name, level, class_name, title, details, event_date, created_by)
           VALUES (?, ?, 'HISTORICAL', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          randomId('sh'),
          studentId,
          hr.category || 'EDUCATION',
          hr.period_label || null,
          hr.program_name || null,
          hr.level || null,
          hr.class_name || null,
          hr.title.trim(),
          hr.details || null,
          normalizeDateISO(hr.event_date) || effectiveEnrollDate,
          actor.id
        )
      );
    }
  }

  // DEVREDEN / AÇILIŞ BORÇ BAKİYESİ (Tahsilat değildir!)
  const openingKurus = tlToKurus(body.opening_balance_tl);
  if (openingKurus > 0) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO opening_balances (id, student_id, period_label, amount_kurus, paid_kurus, effective_date, description, created_by)
         VALUES (?, ?, ?, ?, 0, ?, ?, ?)`
      ).bind(
        randomId('ob'),
        studentId,
        body.opening_balance_period || 'Önceki Dönemden Devreden',
        openingKurus,
        normalizeDateISO(body.opening_balance_date) || effectiveEnrollDate,
        body.opening_balance_note?.trim() || 'Mevcut öğrenci açılış / devreden borç bakiyesi',
        actor.id
      )
    );
  }

  // İSTEĞE BAĞLI İLK ÖDEME PLANI + GEÇMİŞ TAHSİLAT
  if (body.create_payment_plan) {
    const tuition = tlToKurus(body.tuition_fee_tl);
    const book = tlToKurus(body.book_fee_tl);
    const schRate = Math.max(0, Math.min(100, Number(body.scholarship_rate || 0)));
    const schAmt = Math.round((tuition * schRate) / 100);
    const discAmt = tlToKurus(body.discount_tl);
    const netTotal = Math.max(0, tuition + book - schAmt - discAmt);
    const downAmt = Math.min(netTotal, tlToKurus(body.down_payment_tl));
    const instCount = Math.max(1, parseInt(String(body.installment_count || '1'), 10) || 1);
    const firstDue = normalizeDateISO(body.first_due_date) || new Date().toISOString().slice(0, 10);
    const histPaid = tlToKurus(body.historical_paid_tl);

    const planId = randomId('pln');
    const planNo = `PLN-${Date.now().toString().slice(-6)}`;
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO payment_plans (
          id, plan_no, student_id, period_id, program_id, title, is_historical,
          tuition_fee_kurus, book_fee_kurus, scholarship_rate, scholarship_amount_kurus,
          discount_type, discount_amount_kurus, net_total_kurus, down_payment_kurus,
          installment_count, first_due_date, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`
      ).bind(
        planId,
        planNo,
        studentId,
        currentPeriod,
        body.current_program_id || null,
        body.plan_title?.trim() || 'Dönem Eğitim Ödeme Planı',
        body.plan_is_historical ? 1 : 0,
        tuition,
        book,
        schRate,
        schAmt,
        body.discount_type || null,
        discAmt,
        netTotal,
        downAmt,
        instCount,
        firstDue,
        actor.id
      )
    );

    if (schRate > 0 || schAmt > 0) {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO scholarships (id, student_id, payment_plan_id, is_historical, rate_percent, amount_kurus, reason, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(randomId('sch'), studentId, planId, body.plan_is_historical ? 1 : 0, schRate, schAmt, body.scholarship_reason || 'Kayıt Bursu', actor.id)
      );
    }

    if (discAmt > 0 && body.discount_type) {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO discounts (id, student_id, payment_plan_id, is_historical, discount_type, amount_kurus, description, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(randomId('dsc'), studentId, planId, body.plan_is_historical ? 1 : 0, body.discount_type, discAmt, body.discount_note || null, actor.id)
      );
    }

    const instStmts = await createInstallmentsForPlan(c.env.DB, {
      planId,
      studentId,
      netTotalKurus: netTotal,
      downPaymentKurus: downAmt,
      installmentCount: instCount,
      firstDueDate: firstDue,
      initialPaidKurus: histPaid
    });
    stmts.push(...instStmts);

    if (histPaid > 0) {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO payments (
            id, receipt_no, student_id, payment_plan_id, payment_date, amount_kurus,
            payment_method, is_historical, record_status, description, recorded_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'VALID', ?, ?)`
        ).bind(
          randomId('pay'),
          `THS-GEC-${Date.now().toString().slice(-6)}`,
          studentId,
          planId,
          normalizeDateISO(body.historical_paid_date) || effectiveEnrollDate,
          histPaid,
          body.historical_paid_method || 'CASH',
          body.historical_paid_note?.trim() || 'Mevcut öğrenci geçmiş tahsilat kaydı',
          actor.id
        )
      );
    }
  }

  await c.env.DB.batch(stmts);

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_STUDENT',
    entityType: 'STUDENT',
    entityId: studentId,
    studentId,
    summary: `${firstName} ${lastName} (${studentNo}) [${regType}/${status}] olarak sisteme eklendi.`
  });

  return c.json({
    ok: true,
    id: studentId,
    student_no: studentNo,
    parent_id: linkedParentId,
    invite_url: createdParentInviteToken ? `/portal/login?invite=${createdParentInviteToken}` : null
  });
});

// 3. 9 SEKMELİ ÖĞRENCİ DETAYI
studentRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const student = await c.env.DB.prepare(
    `SELECT s.*, pr.name AS program_name, cl.name AS class_name, ap.name AS period_name
     FROM students s
     LEFT JOIN programs pr ON pr.id = s.current_program_id
     LEFT JOIN classes cl ON cl.id = s.current_class_id
     LEFT JOIN academic_periods ap ON ap.id = s.current_period_id
     WHERE s.id = ? AND s.deleted_at IS NULL LIMIT 1`
  )
    .bind(id)
    .first();

  if (!student) return c.json({ ok: false, error: 'Öğrenci kaydı bulunamadı.' }, 404);

  const [
    parentsRes,
    historyRes,
    enrollmentsRes,
    plansRes,
    installmentsRes,
    paymentsRes,
    openingRes,
    scholarshipsRes,
    discountsRes,
    attendanceRes,
    progressRes,
    contractsRes,
    documentsRes,
    auditRes
  ] = await Promise.all([
    c.env.DB.prepare(
      `SELECT psr.id AS relation_id, psr.relation_type, psr.is_primary, psr.is_financial_responsible,
              p.*, u.email AS account_email, u.is_active AS account_active, u.last_login_at
       FROM parent_student_relationships psr
       JOIN parents p ON p.id = psr.parent_id
       LEFT JOIN users u ON u.id = p.user_id
       WHERE psr.student_id = ? AND p.deleted_at IS NULL
       ORDER BY psr.is_primary DESC`
    )
      .bind(id)
      .all(),
    c.env.DB.prepare(`SELECT * FROM student_history WHERE student_id = ? ORDER BY coalesce(event_date, created_at) DESC`).bind(id).all(),
    c.env.DB.prepare(
      `SELECT e.*, pr.name AS program_name, cl.name AS class_name, ap.name AS period_name
       FROM enrollments e
       LEFT JOIN programs pr ON pr.id = e.program_id
       LEFT JOIN classes cl ON cl.id = e.class_id
       LEFT JOIN academic_periods ap ON ap.id = e.period_id
       WHERE e.student_id = ? ORDER BY e.enrolled_at DESC`
    )
      .bind(id)
      .all(),
    c.env.DB.prepare(
      `SELECT pp.*, pr.name AS program_name, ap.name AS period_name
       FROM payment_plans pp
       LEFT JOIN programs pr ON pr.id = pp.program_id
       LEFT JOIN academic_periods ap ON ap.id = pp.period_id
       WHERE pp.student_id = ? ORDER BY pp.created_at DESC`
    )
      .bind(id)
      .all(),
    c.env.DB.prepare(`SELECT * FROM installments WHERE student_id = ? ORDER BY due_date ASC, installment_no ASC`).bind(id).all(),
    c.env.DB.prepare(
      `SELECT py.*, u.full_name AS recorded_by_name
       FROM payments py LEFT JOIN users u ON u.id = py.recorded_by
       WHERE py.student_id = ? ORDER BY py.payment_date DESC, py.created_at DESC`
    )
      .bind(id)
      .all(),
    c.env.DB.prepare(`SELECT * FROM opening_balances WHERE student_id = ? ORDER BY effective_date DESC`).bind(id).all(),
    c.env.DB.prepare(`SELECT * FROM scholarships WHERE student_id = ? ORDER BY created_at DESC`).bind(id).all(),
    c.env.DB.prepare(`SELECT * FROM discounts WHERE student_id = ? ORDER BY created_at DESC`).bind(id).all(),
    c.env.DB.prepare(
      `SELECT a.*, cl.name AS class_name FROM attendance a
       LEFT JOIN classes cl ON cl.id = a.class_id
       WHERE a.student_id = ? ORDER BY a.lesson_date DESC`
    )
      .bind(id)
      .all(),
    c.env.DB.prepare(
      `SELECT prg.*, cl.name AS class_name FROM progress_reports prg
       LEFT JOIN classes cl ON cl.id = prg.class_id
       WHERE prg.student_id = ? ORDER BY prg.report_date DESC`
    )
      .bind(id)
      .all(),
    c.env.DB.prepare(
      `SELECT ct.*, cv.version_code, cv.title AS version_title, p.full_name AS parent_name
       FROM contracts ct
       JOIN contract_versions cv ON cv.id = ct.version_id
       LEFT JOIN parents p ON p.id = ct.parent_id
       WHERE ct.student_id = ? ORDER BY ct.created_at DESC`
    )
      .bind(id)
      .all(),
    c.env.DB.prepare(`SELECT id, student_id, contract_id, doc_type, title, filename, mime_type, size_bytes, is_parent_visible, is_historical, created_at FROM student_documents WHERE student_id = ? ORDER BY created_at DESC`).bind(id).all(),
    c.env.DB.prepare(
      `SELECT a.*, u.full_name AS actor_name FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE a.student_id = ? ORDER BY a.created_at DESC LIMIT 100`
    )
      .bind(id)
      .all()
  ]);

  const activePlansTotal = (plansRes.results as Array<Record<string, unknown>>)
    .filter((p) => p.status !== 'CANCELLED')
    .reduce((acc, p) => acc + Number(p.net_total_kurus || 0), 0);
  const openingTotal = (openingRes.results as Array<Record<string, unknown>>)
    .filter((o) => Number(o.is_active) === 1)
    .reduce((acc, o) => acc + Number(o.amount_kurus || 0), 0);
  const validPayments = (paymentsRes.results as Array<Record<string, unknown>>).filter((p) => p.record_status === 'VALID');
  const currentPaidTotal = validPayments.filter((p) => !p.is_historical).reduce((a, p) => a + Number(p.amount_kurus || 0), 0);
  const historicalPaidTotal = validPayments.filter((p) => Boolean(p.is_historical)).reduce((a, p) => a + Number(p.amount_kurus || 0), 0);
  const paidTotal = currentPaidTotal + historicalPaidTotal;
  const remainingDebt = Math.max(0, activePlansTotal + openingTotal - paidTotal);

  const attList = attendanceRes.results as Array<Record<string, unknown>>;
  const attTotal = attList.length;
  const attPresent = attList.filter((a) => a.status === 'PRESENT').length;
  const attendanceRate = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : null;

  return c.json({
    ok: true,
    student,
    parents: parentsRes.results,
    history: historyRes.results,
    enrollments: enrollmentsRes.results,
    finance: {
      plans: plansRes.results,
      installments: installmentsRes.results,
      payments: paymentsRes.results,
      opening_balances: openingRes.results,
      scholarships: scholarshipsRes.results,
      discounts: discountsRes.results,
      summary: {
        plans_net_kurus: activePlansTotal,
        opening_debt_kurus: openingTotal,
        current_paid_kurus: currentPaidTotal,
        historical_paid_kurus: historicalPaidTotal,
        paid_total_kurus: paidTotal,
        remaining_debt_kurus: remainingDebt
      }
    },
    attendance: {
      records: attList,
      total_lessons: attTotal,
      present_count: attPresent,
      rate_percent: attendanceRate
    },
    progress_reports: progressRes.results,
    contracts: contractsRes.results,
    documents: documentsRes.results,
    audit_logs: auditRes.results
  });
});

// 4. ÖĞRENCİ DÜZENLEME
studentRoutes.put('/:id', async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  const existing = await c.env.DB.prepare('SELECT * FROM students WHERE id = ? AND deleted_at IS NULL').bind(id).first<Record<string, unknown>>();
  if (!existing) return c.json({ ok: false, error: 'Öğrenci bulunamadı.' }, 404);

  const tcCheck = validateTcNoFormat(body.tc_no !== undefined ? body.tc_no : existing.tc_no);
  if (!tcCheck.valid) return c.json({ ok: false, error: tcCheck.reason }, 400);

  let tcHash: string | null = null;
  if (tcCheck.cleaned) {
    tcHash = await sha256Hex(`tc:${tcCheck.cleaned}`);
    const dup = await c.env.DB.prepare('SELECT id, student_no FROM students WHERE tc_no_hash = ? AND id != ? AND deleted_at IS NULL LIMIT 1')
      .bind(tcHash, id)
      .first<{ id: string; student_no: string }>();
    if (dup) return c.json({ ok: false, error: `Bu T.C. Kimlik No başka bir öğrencide kayıtlı (${dup.student_no}).` }, 409);
  }

  const firstName = String(body.first_name ?? existing.first_name).trim();
  const lastName = String(body.last_name ?? existing.last_name).trim();
  const newClassId = body.current_class_id !== undefined ? body.current_class_id || null : existing.current_class_id;

  await c.env.DB.prepare(
    `UPDATE students SET
      tc_no = ?, tc_no_hash = ?, first_name = ?, last_name = ?, mother_name = ?, father_name = ?,
      birth_place = ?, birth_date = ?, gender = ?, school_name = ?, school_grade = ?,
      student_phone = ?, first_enrollment_date = ?, enrollment_end_date = ?, current_period_id = ?, language = ?,
      current_level = ?, current_program_id = ?, current_class_id = ?,
      registration_type = ?, status = ?, notes = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      tcCheck.cleaned,
      tcHash,
      firstName,
      lastName,
      body.mother_name !== undefined ? body.mother_name || null : existing.mother_name,
      body.father_name !== undefined ? body.father_name || null : existing.father_name,
      body.birth_place !== undefined ? body.birth_place || null : existing.birth_place,
      body.birth_date !== undefined ? normalizeDateISO(body.birth_date) : existing.birth_date,
      body.gender !== undefined ? body.gender || null : existing.gender,
      body.school_name !== undefined ? body.school_name || null : existing.school_name,
      body.school_grade !== undefined ? body.school_grade || null : existing.school_grade,
      body.student_phone !== undefined ? normalizePhone(body.student_phone) : existing.student_phone,
      body.first_enrollment_date !== undefined ? normalizeDateISO(body.first_enrollment_date) : existing.first_enrollment_date,
      body.enrollment_end_date !== undefined ? normalizeDateISO(body.enrollment_end_date) : existing.enrollment_end_date,
      body.current_period_id !== undefined ? body.current_period_id || null : existing.current_period_id,
      body.language ?? existing.language,
      body.current_level !== undefined ? body.current_level || null : existing.current_level,
      body.current_program_id !== undefined ? body.current_program_id || null : existing.current_program_id,
      newClassId,
      body.registration_type ?? existing.registration_type,
      body.status ?? existing.status,
      body.notes !== undefined ? body.notes || null : existing.notes,
      id
    )
    .run();

  if (newClassId && newClassId !== existing.current_class_id) {
    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO class_students (id, class_id, student_id, joined_at, is_active) VALUES (?, ?, ?, date('now'), 1)`
    )
      .bind(randomId('cls_st'), newClassId, id)
      .run();
  }

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'UPDATE_STUDENT',
    entityType: 'STUDENT',
    entityId: id,
    studentId: id,
    summary: `${firstName} ${lastName} öğrenci bilgileri güncellendi.`
  });

  return c.json({ ok: true });
});

// 5. ÖĞRENCİ GEÇMİŞ ZAMAN ÇİZELGESİ KAYDI EKLEME
studentRoutes.post('/:id/history', async (c) => {
  const studentId = c.req.param('id');
  const actor = c.get('user');
  const schema = z.object({
    record_scope: z.enum(['HISTORICAL', 'CURRENT']).default('HISTORICAL'),
    category: z.enum(['EDUCATION', 'LEVEL', 'CLASS', 'SCHOLARSHIP', 'DISCOUNT', 'ATTENDANCE', 'NOTE']).default('EDUCATION'),
    period_label: z.string().optional().nullable(),
    program_name: z.string().optional().nullable(),
    level: z.string().optional().nullable(),
    class_name: z.string().optional().nullable(),
    title: z.string().trim().min(2, 'Başlık zorunludur.'),
    details: z.string().optional().nullable(),
    event_date: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ ok: false, error: parsed.error.issues[0]?.message }, 400);

  const hid = randomId('sh');
  const d = parsed.data;
  await c.env.DB.prepare(
    `INSERT INTO student_history (id, student_id, record_scope, category, period_label, program_name, level, class_name, title, details, event_date, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      hid,
      studentId,
      d.record_scope,
      d.category,
      d.period_label || null,
      d.program_name || null,
      d.level || null,
      d.class_name || null,
      d.title,
      d.details || null,
      normalizeDateISO(d.event_date) || new Date().toISOString().slice(0, 10),
      actor.id
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'ADD_STUDENT_HISTORY',
    entityType: 'STUDENT_HISTORY',
    entityId: hid,
    studentId,
    summary: `Öğrenci geçmiş kaydı eklendi: ${d.title}`
  });

  return c.json({ ok: true, id: hid });
});

// 6. VELİ EŞLEŞTİRME & KALDIRMA
studentRoutes.post('/:id/parents', async (c) => {
  const studentId = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!body.parent_id) return c.json({ ok: false, error: 'Veli seçimi zorunludur.' }, 400);

  const relId = randomId('psr');
  await c.env.DB.prepare(
    `INSERT INTO parent_student_relationships (id, parent_id, student_id, relation_type, is_primary, is_financial_responsible)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(parent_id, student_id) DO UPDATE SET relation_type = excluded.relation_type, is_primary = excluded.is_primary`
  )
    .bind(
      relId,
      body.parent_id,
      studentId,
      body.relation_type || 'Veli',
      body.is_primary ? 1 : 0,
      body.is_financial_responsible !== false ? 1 : 0
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'LINK_PARENT',
    entityType: 'PARENT_STUDENT',
    entityId: relId,
    studentId,
    summary: 'Öğrenciye veli ilişkilendirildi.'
  });
  return c.json({ ok: true });
});

studentRoutes.delete('/:id/parents/:relId', async (c) => {
  const studentId = c.req.param('id');
  const relId = c.req.param('relId');
  const actor = c.get('user');
  await c.env.DB.prepare('DELETE FROM parent_student_relationships WHERE id = ? AND student_id = ?').bind(relId, studentId).run();
  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'UNLINK_PARENT',
    entityType: 'PARENT_STUDENT',
    entityId: relId,
    studentId,
    summary: 'Öğrenci-veli bağı kaldırıldı.'
  });
  return c.json({ ok: true });
});

// 7. TOPLU İŞLEMLER (Durum değiştirme, sınıf atama, program atama, veli bağlama)
studentRoutes.post('/bulk', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body.student_ids) ? body.student_ids : [];
  if (!ids.length) return c.json({ ok: false, error: 'En az bir öğrenci seçmelisiniz.' }, 400);

  const stmts: D1PreparedStatement[] = [];
  if (body.action === 'SET_STATUS' && body.status) {
    for (const sid of ids) {
      stmts.push(c.env.DB.prepare(`UPDATE students SET status = ?, updated_at = datetime('now') WHERE id = ?`).bind(body.status, sid));
    }
  } else if (body.action === 'ASSIGN_CLASS' && body.class_id) {
    for (const sid of ids) {
      stmts.push(c.env.DB.prepare(`UPDATE students SET current_class_id = ?, updated_at = datetime('now') WHERE id = ?`).bind(body.class_id, sid));
      stmts.push(c.env.DB.prepare(`INSERT OR IGNORE INTO class_students (id, class_id, student_id, joined_at, is_active) VALUES (?, ?, ?, date('now'), 1)`).bind(randomId('cls_st'), body.class_id, sid));
    }
  } else if (body.action === 'ASSIGN_PROGRAM' && body.program_id) {
    for (const sid of ids) {
      stmts.push(c.env.DB.prepare(`UPDATE students SET current_program_id = ?, updated_at = datetime('now') WHERE id = ?`).bind(body.program_id, sid));
    }
  } else if (body.action === 'LINK_PARENT' && body.parent_id) {
    for (const sid of ids) {
      stmts.push(
        c.env.DB.prepare(
          `INSERT OR IGNORE INTO parent_student_relationships (id, parent_id, student_id, relation_type, is_primary, is_financial_responsible)
           VALUES (?, ?, ?, 'Veli', 0, 1)`
        ).bind(randomId('psr'), body.parent_id, sid)
      );
    }
  } else {
    return c.json({ ok: false, error: 'Geçersiz toplu işlem.' }, 400);
  }

  await c.env.DB.batch(stmts);
  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: `BULK_${body.action}`,
    entityType: 'STUDENT',
    summary: `${ids.length} öğrenci üzerinde toplu işlem (${body.action}) uygulandı.`
  });
  return c.json({ ok: true, count: ids.length });
});
