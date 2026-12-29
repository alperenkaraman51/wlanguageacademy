import { Hono } from 'hono';
import * as XLSX from 'xlsx';
import {
  DISCOUNT_TYPES,
  formatDateTR,
  formatTRY,
  PAYMENT_METHODS,
  REGISTRATION_TYPES,
  STUDENT_STATUSES
} from '../../shared/constants';
import { AppContext } from '../types';
import { generateReportPdf } from '../utils/pdf';
import { requireAdmin, requireAuth, writeAuditLog } from '../utils/security';

export const dashboardReportRoutes = new Hono<AppContext>();
dashboardReportRoutes.use('*', requireAuth, requireAdmin);

// 1. GERÇEK VERİTABANINDAN HESAPLANAN ADMIN DASHBOARD İSTATİSTİK VE GRAFİKLERİ
dashboardReportRoutes.get('/dashboard', async (c) => {
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);

  const [
    countsRow,
    financeRow,
    monthlyStudentsRes,
    monthlyPaymentsRes,
    programDistRes,
    statusDistRes,
    periodDistRes,
    recentStudentsRes,
    recentPaymentsRes
  ] = await Promise.all([
    c.env.DB.prepare(
      `SELECT
        (SELECT COUNT(*) FROM students WHERE deleted_at IS NULL) AS total_students,
        (SELECT COUNT(*) FROM students WHERE deleted_at IS NULL AND status = 'ACTIVE') AS active_students,
        (SELECT COUNT(*) FROM students WHERE deleted_at IS NULL AND registration_type = 'EXISTING') AS existing_students,
        (SELECT COUNT(*) FROM students WHERE deleted_at IS NULL AND registration_type = 'NEW') AS new_period_students,
        (SELECT COUNT(*) FROM applications WHERE status IN ('PENDING','REVIEWING')) AS pending_applications,
        (SELECT COUNT(*) FROM parents WHERE deleted_at IS NULL) AS total_parents,
        (SELECT COUNT(*) FROM classes WHERE status = 'ACTIVE') AS active_classes`
    ).first<Record<string, number>>(),
    c.env.DB.prepare(
      `SELECT
        COALESCE((SELECT SUM(amount_kurus) FROM payments WHERE record_status = 'VALID' AND is_historical = 0 AND substr(payment_date,1,7) = ?), 0) AS this_month_collected,
        COALESCE((SELECT SUM(amount_kurus) FROM payments WHERE record_status = 'VALID'), 0) AS all_paid,
        COALESCE((SELECT SUM(net_total_kurus) FROM payment_plans pp JOIN students s ON s.id = pp.student_id WHERE pp.status != 'CANCELLED' AND s.deleted_at IS NULL), 0) AS all_plans,
        COALESCE((SELECT SUM(amount_kurus) FROM opening_balances ob JOIN students s ON s.id = ob.student_id WHERE ob.is_active = 1 AND s.deleted_at IS NULL), 0) AS all_opening,
        COALESCE((SELECT SUM(amount_kurus - paid_kurus) FROM installments ins JOIN students s ON s.id = ins.student_id WHERE ins.status IN ('PENDING','PARTIAL') AND ins.due_date < ? AND s.deleted_at IS NULL), 0) AS overdue_kurus,
        (SELECT COUNT(DISTINCT ins.student_id) FROM installments ins JOIN students s ON s.id = ins.student_id WHERE ins.status IN ('PENDING','PARTIAL') AND ins.due_date < ? AND s.deleted_at IS NULL) AS overdue_student_count`
    )
      .bind(thisMonth, today, today)
      .first<Record<string, number>>(),
    c.env.DB.prepare(
      `SELECT substr(coalesce(first_enrollment_date, created_at), 1, 7) AS ym, COUNT(*) AS cnt
       FROM students WHERE deleted_at IS NULL
       GROUP BY ym ORDER BY ym DESC LIMIT 12`
    ).all<{ ym: string; cnt: number }>(),
    c.env.DB.prepare(
      `SELECT substr(payment_date, 1, 7) AS ym, SUM(amount_kurus) AS total_kurus
       FROM payments WHERE record_status = 'VALID'
       GROUP BY ym ORDER BY ym DESC LIMIT 12`
    ).all<{ ym: string; total_kurus: number }>(),
    c.env.DB.prepare(
      `SELECT COALESCE(pr.name, 'Program Atanmamış') AS label, COUNT(*) AS cnt
       FROM students s LEFT JOIN programs pr ON pr.id = s.current_program_id
       WHERE s.deleted_at IS NULL GROUP BY label ORDER BY cnt DESC`
    ).all<{ label: string; cnt: number }>(),
    c.env.DB.prepare(
      `SELECT status, COUNT(*) AS cnt FROM students WHERE deleted_at IS NULL GROUP BY status`
    ).all<{ status: string; cnt: number }>(),
    c.env.DB.prepare(
      `SELECT COALESCE(ap.name, 'Belirtilmemiş') AS period_name, COUNT(*) AS cnt
       FROM students s LEFT JOIN academic_periods ap ON ap.id = s.current_period_id
       WHERE s.deleted_at IS NULL GROUP BY period_name ORDER BY period_name ASC`
    ).all<{ period_name: string; cnt: number }>(),
    c.env.DB.prepare(
      `SELECT s.id, s.student_no, s.first_name || ' ' || s.last_name AS full_name, s.registration_type, s.status, pr.name AS program_name, s.created_at
       FROM students s LEFT JOIN programs pr ON pr.id = s.current_program_id
       WHERE s.deleted_at IS NULL ORDER BY s.created_at DESC LIMIT 6`
    ).all(),
    c.env.DB.prepare(
      `SELECT py.id, py.receipt_no, py.payment_date, py.amount_kurus, py.payment_method, py.is_historical,
              s.first_name || ' ' || s.last_name AS student_name
       FROM payments py JOIN students s ON s.id = py.student_id
       WHERE py.record_status = 'VALID' AND s.deleted_at IS NULL
       ORDER BY py.payment_date DESC, py.created_at DESC LIMIT 6`
    ).all()
  ]);

  // Ödeme durumu dağılımı hesapla
  const { results: stuPayRows } = await c.env.DB.prepare(
    `SELECT
      s.id,
      COALESCE((SELECT SUM(net_total_kurus) FROM payment_plans pp WHERE pp.student_id = s.id AND pp.status != 'CANCELLED'), 0) +
      COALESCE((SELECT SUM(amount_kurus) FROM opening_balances ob WHERE ob.student_id = s.id AND ob.is_active = 1), 0) AS oblig,
      COALESCE((SELECT SUM(amount_kurus) FROM payments py WHERE py.student_id = s.id AND py.record_status = 'VALID'), 0) AS paid,
      COALESCE((SELECT COUNT(*) FROM installments ins WHERE ins.student_id = s.id AND ins.status IN ('PENDING','PARTIAL') AND ins.due_date < ?), 0) AS ovd
     FROM students s WHERE s.deleted_at IS NULL`
  )
    .bind(today)
    .all<{ id: string; oblig: number; paid: number; ovd: number }>();

  let payPaid = 0, payCurrent = 0, payOverdue = 0, payNoPlan = 0;
  for (const r of stuPayRows) {
    if (r.oblig === 0 && r.paid === 0) payNoPlan++;
    else if (r.oblig - r.paid <= 0) payPaid++;
    else if (r.ovd > 0) payOverdue++;
    else payCurrent++;
  }

  const totalReceivable = Math.max(
    0,
    Number(financeRow?.all_plans || 0) + Number(financeRow?.all_opening || 0) - Number(financeRow?.all_paid || 0)
  );

  return c.json({
    ok: true,
    stats: {
      total_students: Number(countsRow?.total_students || 0),
      active_students: Number(countsRow?.active_students || 0),
      existing_students: Number(countsRow?.existing_students || 0),
      new_period_students: Number(countsRow?.new_period_students || 0),
      pending_applications: Number(countsRow?.pending_applications || 0),
      total_parents: Number(countsRow?.total_parents || 0),
      active_classes: Number(countsRow?.active_classes || 0),
      this_month_collected_kurus: Number(financeRow?.this_month_collected || 0),
      total_receivable_kurus: totalReceivable,
      overdue_kurus: Number(financeRow?.overdue_kurus || 0),
      overdue_student_count: Number(financeRow?.overdue_student_count || 0)
    },
    charts: {
      monthly_registrations: [...monthlyStudentsRes.results].reverse(),
      monthly_collections: [...monthlyPaymentsRes.results].reverse(),
      program_distribution: programDistRes.results,
      payment_status_distribution: [
        { label: 'Borcu Yok / Tamamlandı', count: payPaid },
        { label: 'Düzenli Devam Eden', count: payCurrent },
        { label: 'Gecikmiş Ödeme', count: payOverdue },
        { label: 'Plan Tanımsız', count: payNoPlan }
      ],
      student_status_distribution: statusDistRes.results.map((s) => ({
        status: s.status,
        label: STUDENT_STATUSES[s.status as keyof typeof STUDENT_STATUSES] || s.status,
        count: s.cnt
      })),
      period_changes: periodDistRes.results
    },
    recent_students: recentStudentsRes.results,
    recent_payments: recentPaymentsRes.results
  });
});

// 2. 13 RAPOR + TARİH ARALIĞI + EXCEL (.xlsx) VE TÜRKÇE PDF DIŞA AKTARMA
dashboardReportRoutes.get('/reports', async (c) => {
  const type = c.req.query('type') || 'ALL_STUDENTS';
  const dateFrom = c.req.query('date_from') || '2020-01-01';
  const dateTo = c.req.query('date_to') || '2035-12-31';
  const exportFmt = c.req.query('export') || '';
  const today = new Date().toISOString().slice(0, 10);

  let title = 'Toplam Öğrenci Listesi';
  let columns: string[] = [];
  let rows: string[][] = [];
  let summary: Array<{ label: string; value: string }> = [];

  const fetchStudentsWhere = async (extraSql = '') => {
    const { results } = await c.env.DB.prepare(
      `SELECT s.*, pr.name AS program_name, cl.name AS class_name,
              (SELECT p.full_name FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id WHERE psr.student_id = s.id LIMIT 1) AS parent_name,
              (SELECT p.phone FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id WHERE psr.student_id = s.id LIMIT 1) AS parent_phone,
              COALESCE((SELECT SUM(net_total_kurus) FROM payment_plans pp WHERE pp.student_id = s.id AND pp.status != 'CANCELLED'), 0) +
              COALESCE((SELECT SUM(amount_kurus) FROM opening_balances ob WHERE ob.student_id = s.id AND ob.is_active = 1), 0) AS total_oblig,
              COALESCE((SELECT SUM(amount_kurus) FROM payments py WHERE py.student_id = s.id AND py.record_status = 'VALID'), 0) AS total_paid
       FROM students s
       LEFT JOIN programs pr ON pr.id = s.current_program_id
       LEFT JOIN classes cl ON cl.id = s.current_class_id
       WHERE s.deleted_at IS NULL
         AND coalesce(s.first_enrollment_date, substr(s.created_at,1,10)) BETWEEN ? AND ?
         ${extraSql}
       ORDER BY s.student_no ASC`
    )
      .bind(dateFrom, dateTo)
      .all<Record<string, unknown>>();
    return results;
  };

  if (['ALL_STUDENTS', 'ACTIVE_STUDENTS', 'EXISTING_STUDENTS', 'NEW_REGISTRATIONS', 'LEFT_STUDENTS'].includes(type)) {
    const filterMap: Record<string, { title: string; sql: string }> = {
      ALL_STUDENTS: { title: 'Toplam Öğrenci Listesi', sql: '' },
      ACTIVE_STUDENTS: { title: 'Aktif Öğrenciler Raporu', sql: "AND s.status = 'ACTIVE'" },
      EXISTING_STUDENTS: { title: 'Mevcut Öğrenciler Raporu', sql: "AND s.registration_type = 'EXISTING'" },
      NEW_REGISTRATIONS: { title: 'Yeni Kayıtlar Raporu', sql: "AND s.registration_type = 'NEW'" },
      LEFT_STUDENTS: { title: 'Öğrenci Ayrılmaları ve Mezunlar', sql: "AND s.status IN ('LEFT','FROZEN','PASSIVE')" }
    };
    title = filterMap[type].title;
    const list = await fetchStudentsWhere(filterMap[type].sql);
    columns = ['Öğrenci No', 'ÖĞRENCİ ADI SOYADI', 'KAYIT BAŞLANGIÇ', 'KAYIT BİTİŞ', 'Kayıt Türü', 'Durum', 'Program / Sınıf', 'Veli / Telefon', 'Kalan Borç'];
    let debtSum = 0;
    rows = list.map((s) => {
      const rem = Math.max(0, Number(s.total_oblig || 0) - Number(s.total_paid || 0));
      debtSum += rem;
      return [
        String(s.student_no),
        `${s.first_name} ${s.last_name}`,
        formatDateTR(s.first_enrollment_date as string),
        formatDateTR(s.enrollment_end_date as string),
        REGISTRATION_TYPES[s.registration_type as keyof typeof REGISTRATION_TYPES] || String(s.registration_type),
        STUDENT_STATUSES[s.status as keyof typeof STUDENT_STATUSES] || String(s.status),
        [s.program_name, s.class_name].filter(Boolean).join(' / ') || '-',
        [s.parent_name, s.parent_phone].filter(Boolean).join(' / ') || '-',
        formatTRY(rem)
      ];
    });
    summary = [
      { label: 'Kayıt Sayısı', value: String(rows.length) },
      { label: 'Toplam Kalan Alacak', value: formatTRY(debtSum) }
    ];
  } else if (type === 'PROGRAM_DISTRIBUTION') {
    title = 'Eğitim Programı Dağılımı Raporu';
    columns = ['Kod', 'Eğitim Programı', 'Dil', 'Seviye', 'Aktif Öğrenci', 'Toplam Öğrenci', 'Varsayılan Ücret'];
    const { results } = await c.env.DB.prepare(
      `SELECT pr.*,
              (SELECT COUNT(*) FROM students s WHERE s.current_program_id = pr.id AND s.deleted_at IS NULL AND s.status = 'ACTIVE') AS active_cnt,
              (SELECT COUNT(*) FROM students s WHERE s.current_program_id = pr.id AND s.deleted_at IS NULL) AS all_cnt
       FROM programs pr ORDER BY pr.language, pr.name`
    ).all<Record<string, unknown>>();
    rows = results.map((r) => [
      String(r.code),
      String(r.name),
      String(r.language),
      String(r.level),
      String(r.active_cnt),
      String(r.all_cnt),
      formatTRY(Number(r.default_fee_kurus || 0))
    ]);
  } else if (type === 'CLASS_DISTRIBUTION') {
    title = 'Sınıf ve Grup Dağılımı Raporu';
    columns = ['Sınıf Kodu', 'Sınıf Adı', 'Program', 'Seviye', 'Eğitmen Etiketi', 'Mevcut / Kontenjan', 'Ders Programı'];
    const { results } = await c.env.DB.prepare(
      `SELECT cl.*, pr.name AS program_name,
              (SELECT COUNT(*) FROM students s WHERE s.current_class_id = cl.id AND s.deleted_at IS NULL AND s.status = 'ACTIVE') AS cnt
       FROM classes cl JOIN programs pr ON pr.id = cl.program_id ORDER BY cl.name`
    ).all<Record<string, unknown>>();
    rows = results.map((r) => [
      String(r.code),
      String(r.name),
      String(r.program_name),
      String(r.level || '-'),
      String(r.instructor_label || '-'),
      `${r.cnt} / ${r.quota}`,
      String(r.schedule_text || '-')
    ]);
  } else if (type === 'MONTHLY_COLLECTION') {
    title = 'Tahsilat Raporu (Tarih Aralıklı)';
    columns = ['Makbuz No', 'Tarih', 'Öğrenci', 'Tutar (TRY)', 'Yöntem', 'Kapsam', 'Durum', 'Açıklama'];
    const { results } = await c.env.DB.prepare(
      `SELECT py.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name
       FROM payments py JOIN students s ON s.id = py.student_id
       WHERE py.payment_date BETWEEN ? AND ? AND s.deleted_at IS NULL
       ORDER BY py.payment_date DESC`
    )
      .bind(dateFrom, dateTo)
      .all<Record<string, unknown>>();
    let validSum = 0;
    rows = results.map((r) => {
      if (r.record_status === 'VALID') validSum += Number(r.amount_kurus || 0);
      return [
        String(r.receipt_no),
        formatDateTR(r.payment_date as string),
        `${r.student_name} (${r.student_no})`,
        formatTRY(Number(r.amount_kurus || 0)),
        PAYMENT_METHODS[r.payment_method as keyof typeof PAYMENT_METHODS] || String(r.payment_method),
        r.is_historical ? 'Geçmiş Tahsilat' : 'Güncel Tahsilat',
        r.record_status === 'VALID' ? 'Geçerli' : `İptal (${r.cancel_reason || ''})`,
        String(r.description || '-')
      ];
    });
    summary = [
      { label: 'İşlem Sayısı', value: String(rows.length) },
      { label: 'Geçerli Tahsilat Toplamı', value: formatTRY(validSum) }
    ];
  } else if (type === 'TOTAL_RECEIVABLES') {
    title = 'Toplam Alacak ve Borç Bakiyesi Raporu';
    const list = await fetchStudentsWhere('');
    columns = ['Öğrenci No', 'Ad Soyad', 'Veli / Telefon', 'Toplam Plan + Devreden', 'Tahsil Edilen', 'Kalan Borç'];
    let sumRem = 0;
    rows = list
      .filter((s) => Number(s.total_oblig || 0) - Number(s.total_paid || 0) > 0)
      .map((s) => {
        const oblig = Number(s.total_oblig || 0);
        const paid = Number(s.total_paid || 0);
        const rem = Math.max(0, oblig - paid);
        sumRem += rem;
        return [
          String(s.student_no),
          `${s.first_name} ${s.last_name}`,
          [s.parent_name, s.parent_phone].filter(Boolean).join(' / ') || '-',
          formatTRY(oblig),
          formatTRY(paid),
          formatTRY(rem)
        ];
      });
    summary = [
      { label: 'Borçlu Öğrenci Sayısı', value: String(rows.length) },
      { label: 'Toplam Alacak', value: formatTRY(sumRem) }
    ];
  } else if (type === 'OVERDUE_PAYMENTS') {
    title = 'Gecikmiş Ödemeler Raporu';
    columns = ['Öğrenci No', 'Ad Soyad', 'Veli / Telefon', 'Taksit', 'Vade Tarihi', 'Taksit Tutarı', 'Kalan Gecikmiş'];
    const { results } = await c.env.DB.prepare(
      `SELECT ins.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name,
              (SELECT p.full_name || ' ' || COALESCE(p.phone,'') FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id WHERE psr.student_id = s.id LIMIT 1) AS parent_contact
       FROM installments ins JOIN students s ON s.id = ins.student_id
       WHERE s.deleted_at IS NULL AND ins.status IN ('PENDING','PARTIAL') AND ins.due_date < ?
       ORDER BY ins.due_date ASC`
    )
      .bind(today)
      .all<Record<string, unknown>>();
    let ovdSum = 0;
    rows = results.map((r) => {
      const rem = Math.max(0, Number(r.amount_kurus || 0) - Number(r.paid_kurus || 0));
      ovdSum += rem;
      return [
        String(r.student_no),
        String(r.student_name),
        String(r.parent_contact || '-'),
        String(r.label || `${r.installment_no}. Taksit`),
        formatDateTR(r.due_date as string),
        formatTRY(Number(r.amount_kurus || 0)),
        formatTRY(rem)
      ];
    });
    summary = [
      { label: 'Gecikmiş Taksit Sayısı', value: String(rows.length) },
      { label: 'Gecikmiş Toplam Tutar', value: formatTRY(ovdSum) }
    ];
  } else if (type === 'SCHOLARSHIPS_DISCOUNTS') {
    title = 'Burs ve İndirim Dağılımı Raporu';
    columns = ['Öğrenci No', 'Ad Soyad', 'Plan No', 'Burs %', 'Burs Tutarı', 'İndirim Türü', 'İndirim Tutarı'];
    const { results } = await c.env.DB.prepare(
      `SELECT pp.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name
       FROM payment_plans pp JOIN students s ON s.id = pp.student_id
       WHERE s.deleted_at IS NULL AND pp.status != 'CANCELLED'
         AND (pp.scholarship_amount_kurus > 0 OR pp.discount_amount_kurus > 0)
       ORDER BY pp.created_at DESC`
    ).all<Record<string, unknown>>();
    rows = results.map((r) => [
      String(r.student_no),
      String(r.student_name),
      String(r.plan_no),
      `%${r.scholarship_rate || 0}`,
      formatTRY(Number(r.scholarship_amount_kurus || 0)),
      r.discount_type ? DISCOUNT_TYPES[r.discount_type as keyof typeof DISCOUNT_TYPES] || String(r.discount_type) : '-',
      formatTRY(Number(r.discount_amount_kurus || 0))
    ]);
  } else if (type === 'ATTENDANCE_RATES') {
    title = 'Öğrenci Devam Oranları Raporu';
    columns = ['Öğrenci No', 'Ad Soyad', 'Sınıf', 'Toplam Ders', 'Katıldı', 'Katılmadı', 'İzinli/Mazeretli', 'Devam Oranı'];
    const { results } = await c.env.DB.prepare(
      `SELECT s.student_no, s.first_name || ' ' || s.last_name AS student_name, cl.name AS class_name,
              COUNT(a.id) AS total_cnt,
              SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_cnt,
              SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_cnt,
              SUM(CASE WHEN a.status IN ('PERMITTED','EXCUSED') THEN 1 ELSE 0 END) AS excused_cnt
       FROM students s
       LEFT JOIN classes cl ON cl.id = s.current_class_id
       LEFT JOIN attendance a ON a.student_id = s.id AND a.lesson_date BETWEEN ? AND ?
       WHERE s.deleted_at IS NULL
       GROUP BY s.id
       HAVING total_cnt > 0
       ORDER BY present_cnt * 1.0 / total_cnt ASC`
    )
      .bind(dateFrom, dateTo)
      .all<Record<string, unknown>>();
    rows = results.map((r) => {
      const tot = Number(r.total_cnt || 0);
      const pr = Number(r.present_cnt || 0);
      const rate = tot > 0 ? `%${Math.round((pr / tot) * 100)}` : '-';
      return [
        String(r.student_no),
        String(r.student_name),
        String(r.class_name || '-'),
        String(tot),
        String(pr),
        String(r.absent_cnt || 0),
        String(r.excused_cnt || 0),
        rate
      ];
    });
  } else if (type === 'PROGRESS_REPORTS') {
    title = 'Öğrenci Gelişim Raporları Özeti';
    columns = ['Tarih', 'Öğrenci', 'Seviye', 'Genel', 'Dinleme', 'Konuşma', 'Okuma', 'Yazma', 'Dilbilgisi / Kelime'];
    const { results } = await c.env.DB.prepare(
      `SELECT prg.*, s.student_no, s.first_name || ' ' || s.last_name AS student_name
       FROM progress_reports prg JOIN students s ON s.id = prg.student_id
       WHERE s.deleted_at IS NULL AND prg.report_date BETWEEN ? AND ?
       ORDER BY prg.report_date DESC`
    )
      .bind(dateFrom, dateTo)
      .all<Record<string, unknown>>();
    rows = results.map((r) => [
      formatDateTR(r.report_date as string),
      `${r.student_name} (${r.student_no})`,
      String(r.overall_level),
      String(r.general_score),
      String(r.listening_score),
      String(r.speaking_score),
      String(r.reading_score),
      String(r.writing_score),
      `${r.grammar_score} / ${r.vocabulary_score}`
    ]);
  }

  if (exportFmt === 'xlsx') {
    const ws = XLSX.utils.aoa_to_sheet([columns, ...rows]);
    ws['!cols'] = columns.map((col) => ({ wch: Math.max(16, col.length + 6) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rapor');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    return new Response(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="WLA_Rapor_${type}.xlsx"`
      }
    });
  }

  if (exportFmt === 'pdf') {
    const pdfBytes = await generateReportPdf(c.env, c.req.url, {
      title,
      dateRangeLabel: `${formatDateTR(dateFrom)} - ${formatDateTR(dateTo)}`,
      columns,
      rows,
      summaryItems: summary
    });
    return new Response(pdfBytes.slice().buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="WLA_Rapor_${type}.pdf"`
      }
    });
  }

  return c.json({ ok: true, title, columns, rows, summary });
});

// 3. SİSTEM AYARLARI
dashboardReportRoutes.get('/settings', async (c) => {
  const row = await c.env.DB.prepare("SELECT value_json FROM system_settings WHERE key = 'academy_profile'").first<{ value_json: string }>();
  const { results: logs } = await c.env.DB.prepare(
    `SELECT a.*, u.full_name AS actor_name FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_user_id
     ORDER BY a.created_at DESC LIMIT 60`
  ).all();
  return c.json({
    ok: true,
    profile: row ? JSON.parse(row.value_json) : {},
    recent_audit_logs: logs
  });
});

dashboardReportRoutes.put('/settings', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare(
    `INSERT INTO system_settings (key, value_json, updated_by, updated_at)
     VALUES ('academy_profile', ?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_by = excluded.updated_by, updated_at = datetime('now')`
  )
    .bind(JSON.stringify(body), actor.id)
    .run();
  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'UPDATE_SETTINGS',
    entityType: 'SYSTEM_SETTINGS',
    summary: 'Kurum sistem ayarları güncellendi.'
  });
  return c.json({ ok: true });
});
