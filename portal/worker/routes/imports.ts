import { Hono } from 'hono';
import * as XLSX from 'xlsx';
import { normalizeDateISO, normalizePhone, splitFullNameTR, tlToKurus, trLower, validateTcNoFormat } from '../../shared/constants';
import { AppContext } from '../types';
import { base64ToUint8, randomId, sha256Hex } from '../utils/crypto';
import { requireAdmin, requireAuth, writeAuditLog } from '../utils/security';
import { createInstallmentsForPlan, generateNextStudentNo } from './students';

export const importRoutes = new Hono<AppContext>();
importRoutes.use('*', requireAuth, requireAdmin);

export const IMPORT_FIELDS = [
  { key: 'full_name', label: 'ÖĞRENCİ ADI SOYADI', aliases: ['öğrenci adı soyadı', 'ogrenci adi soyadi', 'öğrenci ad soyad', 'ogrenci ad soyad', 'ad soyad', 'adı soyadı', 'isim soyisim'] },
  { key: 'enrollment_date', label: 'KAYIT BAŞLANGIÇ', aliases: ['kayıt başlangıç', 'kayit baslangic', 'kayıt başlangıç tarihi', 'kuruma kayıt tarihi', 'kayıt tarihi', 'kayit tarihi', 'ilk kayıt tarihi', 'başlangıç tarihi'] },
  { key: 'enrollment_end_date', label: 'KAYIT BİTİŞ', aliases: ['kayıt bitiş', 'kayit bitis', 'kayıt bitiş tarihi', 'bitiş tarihi', 'bitis tarihi'] },
  { key: 'first_name', label: 'Öğrenci Adı', aliases: ['öğrenci adı', 'ogrenci adi', 'ad', 'adı', 'isim'] },
  { key: 'last_name', label: 'Öğrenci Soyadı', aliases: ['öğrenci soyadı', 'ogrenci soyadi', 'soyad', 'soyadı'] },
  { key: 'student_tc', label: 'Öğrenci T.C. Kimlik No', aliases: ['öğrenci tc', 'öğrenci t.c. kimlik no', 'ogrenci tc', 'tc', 't.c.', 'tc kimlik no'] },
  { key: 'birth_date', label: 'Doğum Tarihi', aliases: ['doğum tarihi', 'dogum tarihi', 'd.tarihi'] },
  { key: 'mother_name', label: 'Anne Adı', aliases: ['anne adı', 'anne adi', 'anne'] },
  { key: 'father_name', label: 'Baba Adı', aliases: ['baba adı', 'baba adi', 'baba'] },
  { key: 'school_name', label: 'Okul', aliases: ['okul', 'öğrenim gördüğü okul', 'okulu'] },
  { key: 'level', label: 'Eğitim Seviyesi', aliases: ['eğitim seviyesi', 'egitim seviyesi', 'seviye', 'kur'] },
  { key: 'program_name', label: 'Eğitim Programı', aliases: ['eğitim programı', 'egitim programi', 'program'] },
  { key: 'status', label: 'Öğrenci Durumu', aliases: ['öğrenci durumu', 'ogrenci durumu', 'durum'] },
  { key: 'parent_first_name', label: 'Veli Adı', aliases: ['veli adı', 'veli adi', 'veli ad soyad'] },
  { key: 'parent_last_name', label: 'Veli Soyadı', aliases: ['veli soyadı', 'veli soyadi'] },
  { key: 'parent_phone', label: 'Veli Telefonu', aliases: ['veli telefonu', 'veli tel', 'telefon', 'cep telefonu'] },
  { key: 'parent_email', label: 'Veli E-posta', aliases: ['veli e-posta', 'veli eposta', 'e-posta', 'email'] },
  { key: 'parent_tc', label: 'Veli T.C. Kimlik No', aliases: ['veli t.c. kimlik no', 'veli tc'] },
  { key: 'tuition_fee', label: 'Eğitim Ücreti', aliases: ['eğitim ücreti', 'egitim ucreti', 'kurs ücreti'] },
  { key: 'book_fee', label: 'Kitap Ücreti', aliases: ['kitap ücreti', 'kitap ucreti', 'materyal ücreti'] },
  { key: 'scholarship_rate', label: 'Burs Yüzdesi', aliases: ['burs yüzdesi', 'burs yuzdesi', 'burs %', 'burs'] },
  { key: 'discount_amount', label: 'İndirim', aliases: ['indirim', 'indirim tutarı'] },
  { key: 'down_payment', label: 'Peşinat', aliases: ['peşinat', 'pesinat'] },
  { key: 'paid_amount', label: 'Ödenen Tutar', aliases: ['ödenen tutar', 'odenen tutar', 'tahsil edilen'] },
  { key: 'remaining_debt', label: 'Kalan Borç', aliases: ['kalan borç', 'kalan borc', 'mevcut borç', 'devreden borç'] },
  { key: 'class_name', label: 'Sınıf', aliases: ['sınıf', 'sinif', 'grup'] },
  { key: 'notes', label: 'Açıklama', aliases: ['açıklama', 'aciklama', 'not'] }
] as const;

function autoMapColumns(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const field of IMPORT_FIELDS) {
    const found = headers.find((h) => {
      const nh = trLower(h);
      return nh === trLower(field.label) || field.aliases.some((a) => nh === trLower(a));
    });
    if (found) mapping[field.key] = found;
  }
  return mapping;
}

function mapStatusInput(raw: string | undefined): 'ACTIVE' | 'PRE_REG' | 'FROZEN' | 'GRADUATED' | 'LEFT' | 'PASSIVE' {
  const s = trLower(raw || '');
  if (s.includes('ön') || s.includes('on kay')) return 'PRE_REG';
  if (s.includes('dondur')) return 'FROZEN';
  if (s.includes('mezun')) return 'GRADUATED';
  if (s.includes('ayrıl') || s.includes('ayril')) return 'LEFT';
  if (s.includes('pasif')) return 'PASSIVE';
  return 'ACTIVE';
}

// 1. STANDART EXCEL ŞABLONU İNDİRME (.xlsx — ÖĞRENCİ ADI SOYADI | KAYIT BAŞLANGIÇ | KAYIT BİTİŞ)
importRoutes.get('/template', async () => {
  const headers = ['ÖĞRENCİ ADI SOYADI', 'KAYIT BAŞLANGIÇ', 'KAYIT BİTİŞ'];
  const sample1 = ['ASYA ŞİŞMAN', '18.01.2026', '18.12.2027'];
  const sample2 = ['EYMEN COŞKUN', '21.02.2026', '15.06.2027'];
  const sample3 = ['YAĞMUR ECE ZENGİN', '15.06.2026', '15.05.2027'];

  const ws = XLSX.utils.aoa_to_sheet([headers, sample1, sample2, sample3]);
  ws['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'ÖĞRENCİLER');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="OGRENCILER_Sablon.xlsx"'
    }
  });
});

// 2. DOSYA YÜKLEME + DRY-RUN ÖN İZLEME & MÜKERRER / HATA ANALİZİ
importRoutes.post('/preview', async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  let rawRows: Record<string, unknown>[] = [];
  let headers: string[] = [];
  const filename = String(body.filename || 'aktarim.xlsx');

  if (body.file_base64) {
    const bytes = base64ToUint8(String(body.file_base64));
    const wb = XLSX.read(bytes, { type: 'array', raw: true });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '', raw: true });
    if (aoa.length < 2) {
      return c.json({ ok: false, error: 'Dosyada başlık satırı dışında veri satırı bulunamadı.' }, 400);
    }
    // Excel'de kardeş öğrenciler için dikey birleştirilmiş (merged) tarih hücrelerini alt satırlara yay
    const merges = (firstSheet['!merges'] || []) as Array<{ s: { r: number; c: number }; e: { r: number; c: number } }>;
    for (const m of merges) {
      const topVal = aoa[m.s.r]?.[m.s.c] ?? '';
      if (topVal === '' || topVal === null || topVal === undefined) continue;
      for (let r = m.s.r; r <= m.e.r; r++) {
        if (!aoa[r]) aoa[r] = [];
        for (let col = m.s.c; col <= m.e.c; col++) {
          if (aoa[r][col] === '' || aoa[r][col] === undefined || aoa[r][col] === null) {
            aoa[r][col] = topVal;
          }
        }
      }
    }
    headers = (aoa[0] as unknown[]).map((h, idx) => String(h || `Sütun ${idx + 1}`).trim());
    for (let r = 1; r < aoa.length; r++) {
      const rowArr = aoa[r] as unknown[];
      if (!rowArr || rowArr.every((v) => String(v ?? '').trim() === '')) continue;
      // Öğrenci adı/soyadı sütunları tamamen boşsa ve sadece birleştirilmiş tarih hücresi kalmışsa satırı atla
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = rowArr[idx] ?? '';
      });
      rawRows.push(obj);
    }
  } else if (Array.isArray(body.raw_rows) && Array.isArray(body.headers)) {
    headers = body.headers;
    rawRows = body.raw_rows;
  } else {
    return c.json({ ok: false, error: 'Geçerli bir Excel (.xlsx) veya CSV dosyası yükleyin.' }, 400);
  }

  if (rawRows.length === 0) {
    return c.json({ ok: false, error: 'Aktarılacak dolu satır bulunamadı.' }, 400);
  }
  if (rawRows.length > 1500) {
    return c.json({ ok: false, error: 'Tek seferde en fazla 1500 öğrenci satırı aktarılabilir.' }, 400);
  }

  const mapping: Record<string, string> = body.column_mapping && Object.keys(body.column_mapping).length > 0
    ? body.column_mapping
    : autoMapColumns(headers);

  // Mevcut öğrencileri ve program/sınıf sözlüklerini çek (mükerrer ve eşleşme kontrolü için)
  const [existingStudentsRes, programsRes, classesRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT s.id, s.student_no, s.tc_no_hash, s.first_name, s.last_name, s.birth_date, s.first_enrollment_date,
              (SELECT p.phone FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id WHERE psr.student_id = s.id LIMIT 1) AS p_phone
       FROM students s WHERE s.deleted_at IS NULL`
    ).all<Record<string, unknown>>(),
    c.env.DB.prepare('SELECT id, name, code, language FROM programs').all<{ id: string; name: string; code: string; language: string }>(),
    c.env.DB.prepare('SELECT id, name, code, program_id FROM classes').all<{ id: string; name: string; code: string; program_id: string }>()
  ]);

  const existingByTcHash = new Map<string, string>();
  const existingFuzzy: Array<Record<string, unknown> & { fn: string; ln: string }> = existingStudentsRes.results.map((es) => ({
    ...es,
    fn: trLower(es.first_name as string),
    ln: trLower(es.last_name as string)
  }));
  for (const es of existingFuzzy) {
    if (es.tc_no_hash) existingByTcHash.set(String(es.tc_no_hash), `${es.student_no}`);
  }

  const seenTcInFile = new Map<string, number>();
  const seenNameInFile = new Map<string, number>();
  const previewRows: Array<Record<string, unknown>> = [];
  let validCount = 0;
  let errorCount = 0;
  let duplicateCount = 0;

  for (let idx = 0; idx < rawRows.length; idx++) {
    const raw = rawRows[idx];
    const rowNo = idx + 2;
    const pick = (key: string): unknown => {
      const col = mapping[key];
      return col ? raw[col] : '';
    };

    const issues: string[] = [];
    let rowStatus: 'VALID' | 'ERROR' | 'DUPLICATE' = 'VALID';
    let duplicateKind: 'NONE' | 'EXACT_TC' | 'POSSIBLE_MATCH' = 'NONE';

    const fullNameRaw = String(pick('full_name') ?? '').trim().replace(/\s+/g, ' ');
    let firstName = String(pick('first_name') ?? '').trim().replace(/\s+/g, ' ');
    let lastName = String(pick('last_name') ?? '').trim().replace(/\s+/g, ' ');

    if (!firstName && !lastName && fullNameRaw) {
      const split = splitFullNameTR(fullNameRaw);
      firstName = split.first_name;
      lastName = split.last_name;
    } else if (firstName && !lastName && firstName.includes(' ')) {
      const split = splitFullNameTR(firstName);
      firstName = split.first_name;
      lastName = split.last_name;
    }

    // Birleştirilmiş tarih hücresinden ötürü ad/soyad tamamen boş kalmış satırları sessizce atla
    if (!firstName && !lastName && !fullNameRaw && !String(pick('student_tc') ?? '').trim()) {
      continue;
    }

    if (!firstName) issues.push('Öğrenci adı eksik.');
    if (!lastName) issues.push('Öğrenci soyadı eksik.');

    const tcRaw = String(pick('student_tc') ?? '').trim();
    const tcCheck = validateTcNoFormat(tcRaw);
    if (!tcCheck.valid) issues.push(`Öğrenci ${tcCheck.reason}`);

    const parentTcRaw = String(pick('parent_tc') ?? '').trim();
    const pTcCheck = validateTcNoFormat(parentTcRaw);
    if (!pTcCheck.valid) issues.push(`Veli ${pTcCheck.reason}`);

    const birthDate = normalizeDateISO(pick('birth_date'));
    if (String(pick('birth_date') ?? '').trim() && !birthDate) {
      issues.push('Doğum tarihi GG.AA.YYYY formatında olmalıdır.');
    }
    const enrollDateRaw = pick('enrollment_date');
    const enrollDate = normalizeDateISO(enrollDateRaw);
    if (String(enrollDateRaw ?? '').trim() && !enrollDate) {
      issues.push('Kayıt başlangıç tarihi GG.AA.YYYY formatında olmalıdır.');
    }
    const enrollEndRaw = pick('enrollment_end_date');
    const enrollEndDate = normalizeDateISO(enrollEndRaw);
    if (String(enrollEndRaw ?? '').trim() && !enrollEndDate) {
      issues.push('Kayıt bitiş tarihi GG.AA.YYYY formatında olmalıdır.');
    }

    const parentFirst = String(pick('parent_first_name') ?? '').trim();
    const parentLast = String(pick('parent_last_name') ?? '').trim();
    const parentFullName = [parentFirst, parentLast].filter(Boolean).join(' ').trim();
    const parentPhone = normalizePhone(String(pick('parent_phone') ?? ''));
    const parentEmail = String(pick('parent_email') ?? '').trim().toLowerCase() || null;

    // Program ve sınıf eşleştirme
    const progText = trLower(String(pick('program_name') ?? ''));
    const matchedProg = progText
      ? programsRes.results.find(
          (p) => trLower(p.name).includes(progText) || progText.includes(trLower(p.name).split('(')[0].trim()) || trLower(p.code) === progText
        )
      : undefined;

    const classText = trLower(String(pick('class_name') ?? ''));
    const matchedClass = classText
      ? classesRes.results.find((cl) => trLower(cl.name) === classText || trLower(cl.code) === classText)
      : undefined;

    if (issues.length > 0) {
      rowStatus = 'ERROR';
      errorCount++;
    } else if (tcCheck.cleaned) {
      const h = await sha256Hex(`tc:${tcCheck.cleaned}`);
      if (existingByTcHash.has(h)) {
        rowStatus = 'DUPLICATE';
        duplicateKind = 'EXACT_TC';
        issues.push(`Aynı T.C. Kimlik No sistemde kayıtlı (${existingByTcHash.get(h)}). Tekrar oluşturulmaz.`);
        duplicateCount++;
      } else if (seenTcInFile.has(h)) {
        rowStatus = 'DUPLICATE';
        duplicateKind = 'EXACT_TC';
        issues.push(`Dosya içinde ${seenTcInFile.get(h)}. satır ile aynı T.C. Kimlik No.`);
        duplicateCount++;
      } else {
        seenTcInFile.set(h, rowNo);
      }
    } else {
      // TC yoksa Türkçe ad + soyad üzerinden mükerrer kontrolü
      const fnL = trLower(firstName);
      const lnL = trLower(lastName);
      const nameKey = `${fnL}|${lnL}`;
      const possible = existingFuzzy.find((es) => es.fn === fnL && es.ln === lnL);
      if (possible) {
        rowStatus = 'DUPLICATE';
        duplicateKind = 'POSSIBLE_MATCH';
        issues.push(`Aynı isimde öğrenci sistemde kayıtlı (${possible.student_no}). İnceleyip onaylayabilir veya atlayabilirsiniz.`);
        duplicateCount++;
      } else if (seenNameInFile.has(nameKey)) {
        rowStatus = 'DUPLICATE';
        duplicateKind = 'POSSIBLE_MATCH';
        issues.push(`Dosya içinde ${seenNameInFile.get(nameKey)}. satır ile aynı öğrenci adı soyadı.`);
        duplicateCount++;
      } else {
        seenNameInFile.set(nameKey, rowNo);
      }
    }

    if (rowStatus === 'VALID') validCount++;

    const normalized = {
      student_tc: tcCheck.cleaned,
      first_name: firstName,
      last_name: lastName,
      birth_date: birthDate,
      mother_name: String(pick('mother_name') ?? '').trim() || null,
      father_name: String(pick('father_name') ?? '').trim() || null,
      school_name: String(pick('school_name') ?? '').trim() || null,
      level: String(pick('level') ?? '').trim() || null,
      program_id: matchedProg?.id || null,
      program_label: matchedProg?.name || (String(pick('program_name') ?? '').trim() || null),
      language: matchedProg?.language || (progText.includes('fran') || progText.includes('delf') || progText.includes('yds') ? 'Fransızca' : 'İngilizce'),
      enrollment_date: enrollDate,
      enrollment_end_date: enrollEndDate,
      status: mapStatusInput(String(pick('status') ?? '')),
      parent_full_name: parentFullName || null,
      parent_phone: parentPhone,
      parent_email: parentEmail,
      parent_tc: pTcCheck.cleaned,
      tuition_kurus: tlToKurus(pick('tuition_fee') as string | number),
      book_kurus: tlToKurus(pick('book_fee') as string | number),
      scholarship_rate: Math.max(0, Math.min(100, Number(String(pick('scholarship_rate') ?? '0').replace('%', '').replace(',', '.')) || 0)),
      discount_kurus: tlToKurus(pick('discount_amount') as string | number),
      down_payment_kurus: tlToKurus(pick('down_payment') as string | number),
      paid_kurus: tlToKurus(pick('paid_amount') as string | number),
      remaining_debt_kurus: tlToKurus(pick('remaining_debt') as string | number),
      class_id: matchedClass?.id || null,
      class_label: matchedClass?.name || (String(pick('class_name') ?? '').trim() || null),
      notes: String(pick('notes') ?? '').trim() || null
    };

    previewRows.push({
      row_number: rowNo,
      row_status: rowStatus,
      duplicate_kind: duplicateKind,
      issues,
      normalized
    });
  }

  const batchId = randomId('imp');
  await c.env.DB.prepare(
    `INSERT INTO import_batches (id, filename, total_rows, imported_count, error_count, skipped_count, duplicate_count, status, created_by)
     VALUES (?, ?, ?, 0, ?, 0, ?, 'PREVIEW', ?)`
  )
    .bind(batchId, filename, previewRows.length, errorCount, duplicateCount, actor.id)
    .run();

  return c.json({
    ok: true,
    batch_id: batchId,
    filename,
    headers,
    column_mapping: mapping,
    raw_rows: rawRows,
    summary: {
      total: previewRows.length,
      valid: validCount,
      error: errorCount,
      duplicate: duplicateCount
    },
    rows: previewRows
  });
});

// 3. ÖN İZLEME SONRASI ONAYLANAN KAYITLARIN GÜVENLİ AKTARIMI
importRoutes.post('/:batchId/commit', async (c) => {
  const batchId = c.req.param('batchId');
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  const batch = await c.env.DB.prepare('SELECT * FROM import_batches WHERE id = ?').bind(batchId).first<Record<string, unknown>>();
  if (!batch || batch.status !== 'PREVIEW') {
    return c.json({ ok: false, error: 'Geçerli bir aktarım ön izlemesi bulunamadı.' }, 400);
  }

  const rowsInput: Array<{
    row_number: number;
    action?: 'IMPORT' | 'SKIP';
    duplicate_kind?: string;
    normalized: Record<string, unknown>;
  }> = Array.isArray(body.rows) ? body.rows : [];

  const currentPeriod =
    (await c.env.DB.prepare('SELECT id FROM academic_periods WHERE is_current = 1 LIMIT 1').first<{ id: string }>())?.id ||
    'per-2026-2027';

  let nextNoSeed = await generateNextStudentNo(c.env.DB);
  const yearPrefix = nextNoSeed.slice(0, 9); // "WLA-2026-"
  let runningSeq = parseInt(nextNoSeed.slice(9), 10) || 1;

  let importedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  let duplicateCount = 0;

  for (const item of rowsInput) {
    const n = item.normalized || {};
    const firstName = String(n.first_name || '').trim();
    const lastName = String(n.last_name || '').trim();

    if (item.action === 'SKIP') {
      skippedCount++;
      await c.env.DB.prepare(
        `INSERT INTO import_rows (id, batch_id, row_number, row_status, issues_json) VALUES (?, ?, ?, 'SKIPPED', '["Admin tarafından atlandı"]')`
      )
        .bind(randomId('ir'), batchId, item.row_number)
        .run();
      continue;
    }

    if (!firstName || !lastName) {
      errorCount++;
      await c.env.DB.prepare(
        `INSERT INTO import_rows (id, batch_id, row_number, row_status, issues_json) VALUES (?, ?, ?, 'ERROR', '["Ad veya soyad eksik"]')`
      )
        .bind(randomId('ir'), batchId, item.row_number)
        .run();
      continue;
    }

    const tcCheck = validateTcNoFormat(n.student_tc as string | null);
    if (!tcCheck.valid) {
      errorCount++;
      await c.env.DB.prepare(
        `INSERT INTO import_rows (id, batch_id, row_number, row_status, issues_json) VALUES (?, ?, ?, 'ERROR', ?)`
      )
        .bind(randomId('ir'), batchId, item.row_number, JSON.stringify([tcCheck.reason]))
        .run();
      continue;
    }

    let tcHash: string | null = null;
    if (tcCheck.cleaned) {
      tcHash = await sha256Hex(`tc:${tcCheck.cleaned}`);
      const dup = await c.env.DB.prepare('SELECT id FROM students WHERE tc_no_hash = ? AND deleted_at IS NULL LIMIT 1').bind(tcHash).first();
      if (dup) {
        duplicateCount++;
        await c.env.DB.prepare(
          `INSERT INTO import_rows (id, batch_id, row_number, row_status, issues_json) VALUES (?, ?, ?, 'DUPLICATE', '["Aynı TC Kimlik No sistemde mevcut"]')`
        )
          .bind(randomId('ir'), batchId, item.row_number)
          .run();
        continue;
      }
    }

    const studentId = randomId('stu');
    const studentNo = `${yearPrefix}${String(runningSeq++).padStart(4, '0')}`;
    const enrollDate = normalizeDateISO(n.enrollment_date);
    const enrollEndDate = normalizeDateISO(n.enrollment_end_date);
    const effectiveDate = enrollDate || new Date().toISOString().slice(0, 10);
    const rowStmts: D1PreparedStatement[] = [];

    rowStmts.push(
      c.env.DB.prepare(
        `INSERT INTO students (
          id, student_no, tc_no, tc_no_hash, first_name, last_name, mother_name, father_name,
          birth_date, school_name, first_enrollment_date, enrollment_end_date, current_period_id, language,
          current_level, current_program_id, current_class_id, registration_type, status,
          notes, import_batch_id, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EXISTING', ?, ?, ?, ?)`
      ).bind(
        studentId,
        studentNo,
        tcCheck.cleaned,
        tcHash,
        firstName,
        lastName,
        n.mother_name || null,
        n.father_name || null,
        normalizeDateISO(n.birth_date),
        n.school_name || null,
        enrollDate,
        enrollEndDate,
        currentPeriod,
        n.language || 'İngilizce',
        n.level || null,
        n.program_id || null,
        n.class_id || null,
        n.status || 'ACTIVE',
        n.notes || null,
        batchId,
        actor.id
      )
    );

    if (n.class_id) {
      rowStmts.push(
        c.env.DB.prepare(`INSERT OR IGNORE INTO class_students (id, class_id, student_id, joined_at, is_active) VALUES (?, ?, ?, ?, 1)`)
          .bind(randomId('cls_st'), n.class_id, studentId, effectiveDate)
      );
    }

    // Veli kaydı (hesapsız oluşturur veya telefon/eposta eşleşirse mevcut veliye bağlar — kardeş desteği!)
    let createdParentId: string | null = null;
    const pName = String(n.parent_full_name || '').trim();
    const pPhone = normalizePhone(n.parent_phone as string | null);
    const pEmail = n.parent_email ? String(n.parent_email).trim().toLowerCase() : null;

    if (pName || pPhone) {
      let existingParent: { id: string } | null = null;
      if (pPhone) {
        existingParent = await c.env.DB.prepare('SELECT id FROM parents WHERE phone = ? AND deleted_at IS NULL LIMIT 1')
          .bind(pPhone)
          .first<{ id: string }>();
      }
      if (!existingParent && pEmail) {
        existingParent = await c.env.DB.prepare('SELECT id FROM parents WHERE lower(email) = ? AND deleted_at IS NULL LIMIT 1')
          .bind(pEmail)
          .first<{ id: string }>();
      }

      const targetParentId = existingParent?.id || randomId('par');
      if (!existingParent) {
        createdParentId = targetParentId;
        const pTc = validateTcNoFormat(n.parent_tc as string | null);
        rowStmts.push(
          c.env.DB.prepare(
            `INSERT INTO parents (id, full_name, tc_no, tc_no_hash, phone, email, import_batch_id, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            targetParentId,
            pName || `${firstName} ${lastName} Velisi`,
            pTc.valid ? pTc.cleaned : null,
            pTc.valid && pTc.cleaned ? await sha256Hex(`tc:${pTc.cleaned}`) : null,
            pPhone,
            pEmail,
            batchId,
            actor.id
          )
        );
      }
      rowStmts.push(
        c.env.DB.prepare(
          `INSERT OR IGNORE INTO parent_student_relationships (id, parent_id, student_id, relation_type, is_primary, is_financial_responsible)
           VALUES (?, ?, ?, 'Veli', 1, 1)`
        ).bind(randomId('psr'), targetParentId, studentId)
      );
    }

    // Finansal bilgiler (Eğitim ücreti varsa ödeme planı + geçmiş tahsilat; yoksa ve sadece Kalan Borç varsa açılış bakiyesi)
    let createdPlanId: string | null = null;
    let createdPaymentId: string | null = null;
    let createdOpeningId: string | null = null;

    const tuition = Number(n.tuition_kurus || 0);
    const book = Number(n.book_kurus || 0);
    const schRate = Number(n.scholarship_rate || 0);
    const disc = Number(n.discount_kurus || 0);
    const down = Number(n.down_payment_kurus || 0);
    const paid = Number(n.paid_kurus || 0);
    const remDebt = Number(n.remaining_debt_kurus || 0);

    if (tuition > 0 || book > 0) {
      createdPlanId = randomId('pln');
      const schAmt = Math.round((tuition * schRate) / 100);
      const net = Math.max(0, tuition + book - schAmt - disc);
      rowStmts.push(
        c.env.DB.prepare(
          `INSERT INTO payment_plans (
            id, plan_no, student_id, period_id, program_id, title, is_historical,
            tuition_fee_kurus, book_fee_kurus, scholarship_rate, scholarship_amount_kurus,
            discount_type, discount_amount_kurus, net_total_kurus, down_payment_kurus,
            installment_count, first_due_date, status, import_batch_id, created_by
          ) VALUES (?, ?, ?, ?, ?, 'Excel Aktarım Ödeme Planı', 0, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'ACTIVE', ?, ?)`
        ).bind(
          createdPlanId,
          `PLN-IMP-${runningSeq}`,
          studentId,
          currentPeriod,
          n.program_id || null,
          tuition,
          book,
          schRate,
          schAmt,
          disc > 0 ? 'OTHER' : null,
          disc,
          net,
          Math.min(net, down),
          effectiveDate,
          batchId,
          actor.id
        )
      );
      const instStmts = await createInstallmentsForPlan(c.env.DB, {
        planId: createdPlanId,
        studentId,
        netTotalKurus: net,
        downPaymentKurus: Math.min(net, down),
        installmentCount: 1,
        firstDueDate: effectiveDate,
        initialPaidKurus: paid
      });
      rowStmts.push(...instStmts);

      if (paid > 0) {
        createdPaymentId = randomId('pay');
        rowStmts.push(
          c.env.DB.prepare(
            `INSERT INTO payments (
              id, receipt_no, student_id, payment_plan_id, payment_date, amount_kurus,
              payment_method, is_historical, record_status, description, import_batch_id, recorded_by
            ) VALUES (?, ?, ?, ?, ?, ?, 'OTHER', 1, 'VALID', 'Excel toplu aktarım geçmiş tahsilatı', ?, ?)`
          ).bind(createdPaymentId, `THS-IMP-${Date.now().toString().slice(-5)}-${runningSeq}`, studentId, createdPlanId, effectiveDate, paid, batchId, actor.id)
        );
      }
    } else if (remDebt > 0) {
      createdOpeningId = randomId('ob');
      rowStmts.push(
        c.env.DB.prepare(
          `INSERT INTO opening_balances (id, student_id, period_label, amount_kurus, paid_kurus, effective_date, description, import_batch_id, created_by)
           VALUES (?, ?, 'Devreden Borç (Excel Aktarım)', ?, 0, ?, 'Excel aktarımından devreden mevcut borç bakiyesi', ?, ?)`
        ).bind(createdOpeningId, studentId, remDebt, effectiveDate, batchId, actor.id)
      );
    }

    rowStmts.push(
      c.env.DB.prepare(
        `INSERT INTO import_rows (id, batch_id, row_number, row_status, created_student_id, created_parent_id, created_plan_id, created_payment_id, created_opening_id)
         VALUES (?, ?, ?, 'IMPORTED', ?, ?, ?, ?, ?)`
      ).bind(randomId('ir'), batchId, item.row_number, studentId, createdParentId, createdPlanId, createdPaymentId, createdOpeningId)
    );

    try {
      await c.env.DB.batch(rowStmts);
      importedCount++;
    } catch {
      errorCount++;
    }
  }

  await c.env.DB.prepare(
    `UPDATE import_batches SET imported_count = ?, error_count = ?, skipped_count = ?, duplicate_count = ?, status = 'COMPLETED'
     WHERE id = ?`
  )
    .bind(importedCount, errorCount, skippedCount, duplicateCount, batchId)
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'EXCEL_IMPORT_COMMIT',
    entityType: 'IMPORT_BATCH',
    entityId: batchId,
    summary: `Excel aktarımı tamamlandı (${batch.filename}): ${importedCount} başarılı, ${duplicateCount} mükerrer, ${skippedCount} atlanan, ${errorCount} hatalı.`
  });

  return c.json({
    ok: true,
    batch_id: batchId,
    summary: {
      imported: importedCount,
      error: errorCount,
      skipped: skippedCount,
      duplicate: duplicateCount
    }
  });
});

// 4. AKTARIM GEÇMİŞİ
importRoutes.get('/history', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ib.*, u.full_name AS created_by_name
     FROM import_batches ib
     LEFT JOIN users u ON u.id = ib.created_by
     WHERE ib.status != 'PREVIEW'
     ORDER BY ib.created_at DESC LIMIT 50`
  ).all();
  return c.json({ ok: true, batches: results });
});

// 5. KONTROLLÜ AKTARIM GERİ ALMA (ROLLBACK)
importRoutes.post('/:batchId/rollback', async (c) => {
  const batchId = c.req.param('batchId');
  const actor = c.get('user');
  const batch = await c.env.DB.prepare('SELECT * FROM import_batches WHERE id = ?').bind(batchId).first<Record<string, unknown>>();
  if (!batch || batch.status !== 'COMPLETED') {
    return c.json({ ok: false, error: 'Yalnızca tamamlanmış aktarımlar geri alınabilir.' }, 400);
  }

  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE payments SET record_status = 'CANCELLED', cancel_reason = 'Excel aktarımı geri alındı', cancelled_by = ?, cancelled_at = datetime('now') WHERE import_batch_id = ?`).bind(actor.id, batchId),
    c.env.DB.prepare(`UPDATE payment_plans SET status = 'CANCELLED', updated_at = datetime('now') WHERE import_batch_id = ?`).bind(batchId),
    c.env.DB.prepare(`UPDATE opening_balances SET is_active = 0 WHERE import_batch_id = ?`).bind(batchId),
    c.env.DB.prepare(`UPDATE students SET deleted_at = datetime('now'), status = 'PASSIVE' WHERE import_batch_id = ?`).bind(batchId),
    c.env.DB.prepare(`UPDATE parents SET deleted_at = datetime('now') WHERE import_batch_id = ? AND user_id IS NULL`).bind(batchId),
    c.env.DB.prepare(`UPDATE import_rows SET row_status = 'ROLLED_BACK' WHERE batch_id = ? AND row_status = 'IMPORTED'`).bind(batchId),
    c.env.DB.prepare(`UPDATE import_batches SET status = 'ROLLED_BACK', rolled_back_at = datetime('now'), rolled_back_by = ? WHERE id = ?`).bind(actor.id, batchId)
  ]);

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'EXCEL_IMPORT_ROLLBACK',
    entityType: 'IMPORT_BATCH',
    entityId: batchId,
    summary: `Excel aktarım grubu (${batch.filename}) kontrollü olarak geri alındı.`
  });

  return c.json({ ok: true });
});
