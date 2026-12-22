import { Hono } from 'hono';
import { normalizeDateISO, tlToKurus } from '../../shared/constants';
import { AppContext } from '../types';
import { randomId } from '../utils/crypto';
import { requireAdmin, requireAuth, writeAuditLog } from '../utils/security';
import { createInstallmentsForPlan } from './students';

export const financeRoutes = new Hono<AppContext>();
financeRoutes.use('*', requireAuth, requireAdmin);

async function recalculatePlanAllocations(db: D1Database, planId: string): Promise<void> {
  const validPaidRow = await db
    .prepare(`SELECT COALESCE(SUM(amount_kurus), 0) AS total FROM payments WHERE payment_plan_id = ? AND record_status = 'VALID'`)
    .bind(planId)
    .first<{ total: number }>();

  let budget = Number(validPaidRow?.total || 0);
  const { results: insts } = await db
    .prepare(`SELECT id, amount_kurus FROM installments WHERE payment_plan_id = ? AND status != 'CANCELLED' ORDER BY due_date ASC, installment_no ASC`)
    .bind(planId)
    .all<{ id: string; amount_kurus: number }>();

  const stmts: D1PreparedStatement[] = [];
  let allPaid = insts.length > 0;
  for (const ins of insts) {
    const alloc = Math.min(ins.amount_kurus, budget);
    budget -= alloc;
    const st = alloc >= ins.amount_kurus ? 'PAID' : alloc > 0 ? 'PARTIAL' : 'PENDING';
    if (st !== 'PAID') allPaid = false;
    stmts.push(db.prepare(`UPDATE installments SET paid_kurus = ?, status = ? WHERE id = ?`).bind(alloc, st, ins.id));
  }
  if (insts.length > 0) {
    stmts.push(
      db.prepare(`UPDATE payment_plans SET status = ?, updated_at = datetime('now') WHERE id = ? AND status != 'CANCELLED'`)
        .bind(allPaid ? 'COMPLETED' : 'ACTIVE', planId)
    );
  }
  if (stmts.length > 0) await db.batch(stmts);
}

// 1. FİNANS GENEL LİSTESİ
financeRoutes.get('/overview', async (c) => {
  const today = new Date().toISOString().slice(0, 10);
  const monthPrefix = today.slice(0, 7);

  const [plansRes, paymentsRes, overdueRes, openingRes, kpiRow] = await Promise.all([
    c.env.DB.prepare(
      `SELECT pp.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name, pr.name AS program_name,
              COALESCE((SELECT SUM(amount_kurus) FROM payments py WHERE py.payment_plan_id = pp.id AND py.record_status = 'VALID'), 0) AS paid_kurus
       FROM payment_plans pp
       JOIN students s ON s.id = pp.student_id
       LEFT JOIN programs pr ON pr.id = pp.program_id
       WHERE s.deleted_at IS NULL
       ORDER BY pp.created_at DESC LIMIT 200`
    ).all(),
    c.env.DB.prepare(
      `SELECT py.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name,
              u.full_name AS recorded_by_name, cu.full_name AS cancelled_by_name
       FROM payments py
       JOIN students s ON s.id = py.student_id
       LEFT JOIN users u ON u.id = py.recorded_by
       LEFT JOIN users cu ON cu.id = py.cancelled_by
       WHERE s.deleted_at IS NULL
       ORDER BY py.payment_date DESC, py.created_at DESC LIMIT 200`
    ).all(),
    c.env.DB.prepare(
      `SELECT ins.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name,
              (SELECT p.phone FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id WHERE psr.student_id = s.id LIMIT 1) AS parent_phone
       FROM installments ins
       JOIN students s ON s.id = ins.student_id
       WHERE s.deleted_at IS NULL AND ins.status IN ('PENDING','PARTIAL') AND ins.due_date < ?
       ORDER BY ins.due_date ASC LIMIT 100`
    )
      .bind(today)
      .all(),
    c.env.DB.prepare(
      `SELECT ob.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name
       FROM opening_balances ob
       JOIN students s ON s.id = ob.student_id
       WHERE s.deleted_at IS NULL AND ob.is_active = 1
       ORDER BY ob.effective_date DESC`
    ).all(),
    c.env.DB.prepare(
      `SELECT
        COALESCE((SELECT SUM(amount_kurus) FROM payments WHERE record_status = 'VALID' AND is_historical = 0 AND substr(payment_date,1,7) = ?), 0) AS this_month_collected,
        COALESCE((SELECT SUM(amount_kurus) FROM payments WHERE record_status = 'VALID' AND is_historical = 0), 0) AS total_current_collected,
        COALESCE((SELECT SUM(amount_kurus) FROM payments WHERE record_status = 'VALID' AND is_historical = 1), 0) AS total_historical_collected,
        COALESCE((SELECT SUM(net_total_kurus) FROM payment_plans pp JOIN students s ON s.id = pp.student_id WHERE pp.status != 'CANCELLED' AND s.deleted_at IS NULL), 0) AS total_plans_net,
        COALESCE((SELECT SUM(amount_kurus) FROM opening_balances ob JOIN students s ON s.id = ob.student_id WHERE ob.is_active = 1 AND s.deleted_at IS NULL), 0) AS total_opening_debt,
        COALESCE((SELECT SUM(amount_kurus - paid_kurus) FROM installments ins JOIN students s ON s.id = ins.student_id WHERE ins.status IN ('PENDING','PARTIAL') AND ins.due_date < ? AND s.deleted_at IS NULL), 0) AS total_overdue_kurus`
    )
      .bind(monthPrefix, today)
      .first<Record<string, number>>()
  ]);

  const totalPaid = Number(kpiRow?.total_current_collected || 0) + Number(kpiRow?.total_historical_collected || 0);
  const totalObligation = Number(kpiRow?.total_plans_net || 0) + Number(kpiRow?.total_opening_debt || 0);

  return c.json({
    ok: true,
    kpis: {
      this_month_collected_kurus: Number(kpiRow?.this_month_collected || 0),
      total_current_collected_kurus: Number(kpiRow?.total_current_collected || 0),
      total_historical_collected_kurus: Number(kpiRow?.total_historical_collected || 0),
      total_opening_debt_kurus: Number(kpiRow?.total_opening_debt || 0),
      total_receivable_kurus: Math.max(0, totalObligation - totalPaid),
      total_overdue_kurus: Number(kpiRow?.total_overdue_kurus || 0)
    },
    plans: plansRes.results,
    payments: paymentsRes.results,
    overdue_installments: overdueRes.results,
    opening_balances: openingRes.results
  });
});

// 2. ÖĞRENCİ ÖDEME PLANI OLUŞTURMA (Özel veya aylık otomatik taksitlendirme ile)
financeRoutes.post('/plans', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!body.student_id) return c.json({ ok: false, error: 'Öğrenci seçimi zorunludur.' }, 400);

  const tuition = tlToKurus(body.tuition_fee_tl);
  const book = tlToKurus(body.book_fee_tl);
  const schRate = Math.max(0, Math.min(100, Number(body.scholarship_rate || 0)));
  const schAmt = body.scholarship_amount_tl !== undefined && body.scholarship_amount_tl !== ''
    ? tlToKurus(body.scholarship_amount_tl)
    : Math.round((tuition * schRate) / 100);
  const discType = ['SIBLING', 'CORPORATE', 'MERIT', 'STAFF', 'TEACHER', 'OTHER'].includes(body.discount_type)
    ? body.discount_type
    : null;
  const discAmt = tlToKurus(body.discount_amount_tl);
  const netTotal = Math.max(0, tuition + book - schAmt - discAmt);
  const downAmt = Math.min(netTotal, tlToKurus(body.down_payment_tl));
  const instCount = Math.max(1, parseInt(String(body.installment_count || '1'), 10) || 1);
  const firstDue = normalizeDateISO(body.first_due_date) || new Date().toISOString().slice(0, 10);
  const isHist = body.is_historical ? 1 : 0;

  const planId = randomId('pln');
  const planNo = `PLN-${Date.now().toString().slice(-6)}`;
  const currentPeriod =
    body.period_id ||
    (await c.env.DB.prepare('SELECT id FROM academic_periods WHERE is_current = 1 LIMIT 1').first<{ id: string }>())?.id ||
    'per-2026-2027';

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO payment_plans (
        id, plan_no, student_id, period_id, program_id, title, is_historical,
        tuition_fee_kurus, book_fee_kurus, scholarship_rate, scholarship_amount_kurus,
        discount_type, discount_amount_kurus, net_total_kurus, down_payment_kurus,
        installment_count, first_due_date, status, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`
    ).bind(
      planId,
      planNo,
      body.student_id,
      currentPeriod,
      body.program_id || null,
      body.title?.trim() || (isHist ? 'Geçmiş Dönem Ödeme Planı' : 'Eğitim Dönemi Ödeme Planı'),
      isHist,
      tuition,
      book,
      schRate,
      schAmt,
      discType,
      discAmt,
      netTotal,
      downAmt,
      instCount,
      firstDue,
      body.notes?.trim() || null,
      actor.id
    )
  ];

  if (schRate > 0 || schAmt > 0) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO scholarships (id, student_id, payment_plan_id, is_historical, rate_percent, amount_kurus, reason, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(randomId('sch'), body.student_id, planId, isHist, schRate, schAmt, body.scholarship_reason || 'Eğitim Bursu', actor.id)
    );
  }

  if (discAmt > 0 && discType) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO discounts (id, student_id, payment_plan_id, is_historical, discount_type, amount_kurus, description, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(randomId('dsc'), body.student_id, planId, isHist, discType, discAmt, body.discount_description || null, actor.id)
    );
  }

  if (Array.isArray(body.custom_installments) && body.custom_installments.length > 0) {
    let idx = 1;
    for (const ci of body.custom_installments) {
      const amt = tlToKurus(ci.amount_tl);
      if (amt <= 0) continue;
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO installments (id, payment_plan_id, student_id, installment_no, label, due_date, amount_kurus, paid_kurus, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'PENDING')`
        ).bind(
          randomId('ins'),
          planId,
          body.student_id,
          idx,
          ci.label || `${idx}. Taksit`,
          normalizeDateISO(ci.due_date) || firstDue,
          amt
        )
      );
      idx++;
    }
  } else {
    const instStmts = await createInstallmentsForPlan(c.env.DB, {
      planId,
      studentId: body.student_id,
      netTotalKurus: netTotal,
      downPaymentKurus: downAmt,
      installmentCount: instCount,
      firstDueDate: firstDue
    });
    stmts.push(...instStmts);
  }

  await c.env.DB.batch(stmts);

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_PAYMENT_PLAN',
    entityType: 'PAYMENT_PLAN',
    entityId: planId,
    studentId: body.student_id,
    summary: `Ödeme planı (${planNo}) oluşturuldu.`
  });

  return c.json({ ok: true, id: planId, plan_no: planNo, net_total_kurus: netTotal });
});

// 3. MEVCUT / DEVREDEN AÇILIŞ BORÇ BAKİYESİ TANIMLAMA (Tahsilat olarak gösterilmez!)
financeRoutes.post('/opening-balances', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const amount = tlToKurus(body.amount_tl);
  if (!body.student_id || amount <= 0) {
    return c.json({ ok: false, error: 'Öğrenci seçimi ve geçerli bir devreden borç tutarı zorunludur.' }, 400);
  }

  const id = randomId('ob');
  const effDate = normalizeDateISO(body.effective_date) || new Date().toISOString().slice(0, 10);
  await c.env.DB.prepare(
    `INSERT INTO opening_balances (id, student_id, period_label, amount_kurus, paid_kurus, effective_date, description, created_by)
     VALUES (?, ?, ?, ?, 0, ?, ?, ?)`
  )
    .bind(
      id,
      body.student_id,
      body.period_label?.trim() || 'Önceki Dönemden Devreden Bakiye',
      amount,
      effDate,
      body.description?.trim() || 'Açılış / devreden borç bakiyesi',
      actor.id
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CREATE_OPENING_BALANCE',
    entityType: 'OPENING_BALANCE',
    entityId: id,
    studentId: body.student_id,
    summary: 'Öğrenciye açılış / devreden borç bakiyesi tanımlandı.'
  });

  return c.json({ ok: true, id });
});

// 4. TAHSİLAT KAYDETME (Güncel veya Geçmiş Tarihli Tahsilat + Kısmi Ödeme Desteği)
financeRoutes.post('/payments', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const amount = tlToKurus(body.amount_tl);
  if (!body.student_id || amount <= 0) {
    return c.json({ ok: false, error: 'Öğrenci ve sıfırdan büyük tahsilat tutarı zorunludur.' }, 400);
  }

  const method = ['CASH', 'EFT', 'CARD', 'OTHER'].includes(body.payment_method) ? body.payment_method : 'CASH';
  const payDate = normalizeDateISO(body.payment_date) || new Date().toISOString().slice(0, 10);
  const isHist = body.is_historical ? 1 : 0;

  let planId: string | null = body.payment_plan_id || null;
  if (!planId && !body.opening_balance_id) {
    const activePlan = await c.env.DB.prepare(
      `SELECT id FROM payment_plans WHERE student_id = ? AND status = 'ACTIVE' ORDER BY created_at DESC LIMIT 1`
    )
      .bind(body.student_id)
      .first<{ id: string }>();
    planId = activePlan?.id || null;
  }

  const paymentId = randomId('pay');
  const receiptNo = `${isHist ? 'THS-GEC' : 'THS'}-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;

  await c.env.DB.prepare(
    `INSERT INTO payments (
      id, receipt_no, student_id, payment_plan_id, installment_id, opening_balance_id,
      payment_date, amount_kurus, payment_method, is_historical, record_status, description, recorded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'VALID', ?, ?)`
  )
    .bind(
      paymentId,
      receiptNo,
      body.student_id,
      planId,
      body.installment_id || null,
      body.opening_balance_id || null,
      payDate,
      amount,
      method,
      isHist,
      body.description?.trim() || (isHist ? 'Geçmiş dönem tahsilatı' : 'Dönem tahsilatı'),
      actor.id
    )
    .run();

  if (planId) {
    await recalculatePlanAllocations(c.env.DB, planId);
  } else if (body.opening_balance_id) {
    const obPaid = await c.env.DB.prepare(
      `SELECT COALESCE(SUM(amount_kurus), 0) AS total FROM payments WHERE opening_balance_id = ? AND record_status = 'VALID'`
    )
      .bind(body.opening_balance_id)
      .first<{ total: number }>();
    await c.env.DB.prepare(`UPDATE opening_balances SET paid_kurus = ? WHERE id = ?`)
      .bind(Number(obPaid?.total || 0), body.opening_balance_id)
      .run();
  }

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: isHist ? 'RECORD_HISTORICAL_PAYMENT' : 'RECORD_PAYMENT',
    entityType: 'PAYMENT',
    entityId: paymentId,
    studentId: body.student_id,
    summary: `${isHist ? 'Geçmiş tahsilat' : 'Tahsilat'} kaydedildi (${receiptNo}, ${method}).`
  });

  return c.json({ ok: true, id: paymentId, receipt_no: receiptNo });
});

// 5. SİLMEDEN GEREKÇELİ TAHSİLAT İPTAL / DÜZELTME
financeRoutes.post('/payments/:id/cancel', async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const reason = String(body.reason || '').trim();
  if (reason.length < 4) {
    return c.json({ ok: false, error: 'Tahsilat iptali için en az 4 karakterlik iptal/düzeltme gerekçesi yazılmalıdır.' }, 400);
  }

  const pay = await c.env.DB.prepare('SELECT * FROM payments WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!pay) return c.json({ ok: false, error: 'Tahsilat kaydı bulunamadı.' }, 404);
  if (pay.record_status === 'CANCELLED') {
    return c.json({ ok: false, error: 'Bu tahsilat zaten iptal edilmiş.' }, 409);
  }

  await c.env.DB.prepare(
    `UPDATE payments SET record_status = 'CANCELLED', cancel_reason = ?, cancelled_by = ?, cancelled_at = datetime('now') WHERE id = ?`
  )
    .bind(reason, actor.id, id)
    .run();

  if (pay.payment_plan_id) {
    await recalculatePlanAllocations(c.env.DB, String(pay.payment_plan_id));
  }
  if (pay.opening_balance_id) {
    const obPaid = await c.env.DB.prepare(
      `SELECT COALESCE(SUM(amount_kurus), 0) AS total FROM payments WHERE opening_balance_id = ? AND record_status = 'VALID'`
    )
      .bind(pay.opening_balance_id)
      .first<{ total: number }>();
    await c.env.DB.prepare(`UPDATE opening_balances SET paid_kurus = ? WHERE id = ?`)
      .bind(Number(obPaid?.total || 0), pay.opening_balance_id)
      .run();
  }

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'CANCEL_PAYMENT',
    entityType: 'PAYMENT',
    entityId: id,
    studentId: String(pay.student_id),
    summary: `Tahsilat (${pay.receipt_no}) silinmeden gerekçeli iptal edildi: ${reason}`
  });

  return c.json({ ok: true });
});
