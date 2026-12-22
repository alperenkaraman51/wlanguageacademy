import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from 'pdf-lib';
import { DISCOUNT_TYPES, formatDateTR, formatTRY, SIGNATURE_MODES } from '../../shared/constants';
import { EnvBindings } from '../types';

function asciiFallback(s: string): string {
  return String(s || '')
    .replace(/₺/g, 'TL')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/[^\x20-\x7E]/g, ' ');
}

async function loadFonts(pdfDoc: PDFDocument, env: EnvBindings, reqUrl: string): Promise<{ reg: PDFFont; bold: PDFFont; unicode: boolean }> {
  try {
    pdfDoc.registerFontkit(fontkit);
    const [regRes, boldRes] = await Promise.all([
      env.ASSETS.fetch(new URL('/portal/fonts/Roboto-Regular.ttf', reqUrl)),
      env.ASSETS.fetch(new URL('/portal/fonts/Roboto-Bold.ttf', reqUrl))
    ]);
    if (regRes.ok && boldRes.ok) {
      const [regBuf, boldBuf] = await Promise.all([regRes.arrayBuffer(), boldRes.arrayBuffer()]);
      const reg = await pdfDoc.embedFont(regBuf);
      const bold = await pdfDoc.embedFont(boldBuf);
      return { reg, bold, unicode: true };
    }
  } catch {
    // Fallback to standard fonts with Turkish transliteration if ASSETS unavailable in test context
  }
  const reg = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  return { reg, bold, unicode: false };
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number, unicode: boolean): string[] {
  const safe = unicode ? String(text || '') : asciiFallback(text);
  const words = safe.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export interface ContractSnapshot {
  contract_no: string;
  version_code: string;
  version_title: string;
  created_date: string;
  signature_mode: keyof typeof SIGNATURE_MODES;
  student: {
    student_no: string;
    full_name: string;
    tc_no: string | null;
    birth_date: string | null;
    school_name: string | null;
    program_name: string | null;
    level: string | null;
    class_name: string | null;
  };
  parent: {
    full_name: string;
    tc_no: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    relation: string | null;
  } | null;
  plan: {
    plan_no: string;
    tuition_fee_kurus: number;
    book_fee_kurus: number;
    scholarship_rate: number;
    scholarship_amount_kurus: number;
    discount_type: string | null;
    discount_amount_kurus: number;
    net_total_kurus: number;
    down_payment_kurus: number;
    installment_count: number;
  } | null;
  installments: Array<{
    label: string;
    due_date: string;
    amount_kurus: number;
    paid_kurus: number;
  }>;
  clauses: Array<{ no: number; title: string; body: string }>;
}

export async function generateContractPdf(
  env: EnvBindings,
  reqUrl: string,
  snap: ContractSnapshot
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const { reg, bold, unicode } = await loadFonts(pdfDoc, env, reqUrl);
  const t = (s: string) => (unicode ? String(s || '') : asciiFallback(s));

  const purple = rgb(0.357, 0.165, 0.525);
  const orange = rgb(0.949, 0.549, 0.157);
  const ink = rgb(0.12, 0.08, 0.19);
  const muted = rgb(0.42, 0.4, 0.5);
  const lineCol = rgb(0.88, 0.86, 0.93);

  let page: PDFPage = pdfDoc.addPage([595.28, 841.89]); // A4
  let y = 795;

  const ensureSpace = (need: number) => {
    if (y - need < 55) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = 795;
    }
  };

  // Header Banner
  page.drawRectangle({ x: 36, y: y - 48, width: 523, height: 56, color: purple });
  page.drawRectangle({ x: 36, y: y - 51, width: 523, height: 3, color: orange });
  page.drawText(t('W LANGUAGE ACADEMY'), { x: 50, y: y - 16, size: 15, font: bold, color: rgb(1, 1, 1) });
  page.drawText(t(snap.version_title), { x: 50, y: y - 34, size: 9.5, font: reg, color: rgb(0.93, 0.9, 0.98) });
  page.drawText(t(`Sözleşme No: ${snap.contract_no}`), { x: 390, y: y - 18, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText(t(`Tarih: ${formatDateTR(snap.created_date)} | Sürüm: ${snap.version_code}`), {
    x: 360,
    y: y - 34,
    size: 8,
    font: reg,
    color: rgb(0.93, 0.9, 0.98)
  });
  y -= 72;

  const drawSectionTitle = (title: string) => {
    ensureSpace(34);
    page.drawRectangle({ x: 36, y: y - 16, width: 523, height: 20, color: rgb(0.96, 0.94, 0.99) });
    page.drawText(t(title), { x: 44, y: y - 11, size: 10, font: bold, color: purple });
    y -= 26;
  };

  const drawKeyValRow = (k1: string, v1: string, k2?: string, v2?: string) => {
    ensureSpace(18);
    page.drawText(t(`${k1}:`), { x: 44, y, size: 8.8, font: bold, color: muted });
    page.drawText(t(v1 || '-').slice(0, 38), { x: 130, y, size: 9, font: reg, color: ink });
    if (k2) {
      page.drawText(t(`${k2}:`), { x: 310, y, size: 8.8, font: bold, color: muted });
      page.drawText(t(v2 || '-').slice(0, 34), { x: 395, y, size: 9, font: reg, color: ink });
    }
    y -= 15;
  };

  // 1. Öğrenci Bilgileri
  drawSectionTitle('1. ÖĞRENCİ VE EĞİTİM BİLGİLERİ');
  drawKeyValRow('Öğrenci Ad Soyad', snap.student.full_name, 'Öğrenci No', snap.student.student_no);
  drawKeyValRow('T.C. Kimlik No', snap.student.tc_no || '-', 'Doğum Tarihi', formatDateTR(snap.student.birth_date));
  drawKeyValRow('Eğitim Programı', snap.student.program_name || '-', 'Seviye / Sınıf', `${snap.student.level || '-'} / ${snap.student.class_name || '-'}`);
  drawKeyValRow('Okulu', snap.student.school_name || '-');
  y -= 4;

  // 2. Veli Bilgileri
  drawSectionTitle('2. VELİ / YASAL TEMSİLCİ BİLGİLERİ');
  if (snap.parent) {
    drawKeyValRow('Veli Ad Soyad', snap.parent.full_name, 'Yakınlık', snap.parent.relation || 'Veli');
    drawKeyValRow('T.C. Kimlik No', snap.parent.tc_no || '-', 'Telefon', snap.parent.phone || '-');
    drawKeyValRow('E-posta', snap.parent.email || '-', 'Adres', (snap.parent.address || '-').slice(0, 34));
  } else {
    drawKeyValRow('Veli Kaydı', 'Reşit öğrenci / Veli bilgisi sonradan eklenecektir');
  }
  y -= 4;

  // 3. Ücret, Burs, İndirim ve Ödeme Planı
  drawSectionTitle('3. EĞİTİM ÜCRETİ, BURS, İNDİRİM VE TAKSİT PLANI');
  if (snap.plan) {
    const discLabel = snap.plan.discount_type
      ? DISCOUNT_TYPES[snap.plan.discount_type as keyof typeof DISCOUNT_TYPES] || snap.plan.discount_type
      : 'Yok';
    drawKeyValRow('Eğitim Ücreti', formatTRY(snap.plan.tuition_fee_kurus), 'Kitap / Materyal', formatTRY(snap.plan.book_fee_kurus));
    drawKeyValRow(
      `Burs (%${snap.plan.scholarship_rate})`,
      formatTRY(snap.plan.scholarship_amount_kurus),
      `İndirim (${discLabel})`,
      formatTRY(snap.plan.discount_amount_kurus)
    );
    drawKeyValRow('NET TOPLAM ÜCRET', formatTRY(snap.plan.net_total_kurus), 'Peşinat / Taksit', `${formatTRY(snap.plan.down_payment_kurus)} / ${snap.plan.installment_count} Taksit`);

    if (snap.installments.length > 0) {
      y -= 4;
      ensureSpace(24);
      page.drawLine({ start: { x: 44, y: y + 6 }, end: { x: 550, y: y + 6 }, thickness: 0.7, color: lineCol });
      page.drawText(t('Taksit'), { x: 48, y: y - 5, size: 8.5, font: bold, color: purple });
      page.drawText(t('Vade Tarihi'), { x: 190, y: y - 5, size: 8.5, font: bold, color: purple });
      page.drawText(t('Tutar (TRY)'), { x: 320, y: y - 5, size: 8.5, font: bold, color: purple });
      page.drawText(t('Ödenen'), { x: 440, y: y - 5, size: 8.5, font: bold, color: purple });
      y -= 16;

      for (const ins of snap.installments.slice(0, 14)) {
        ensureSpace(15);
        page.drawText(t(ins.label), { x: 48, y, size: 8.3, font: reg, color: ink });
        page.drawText(t(formatDateTR(ins.due_date)), { x: 190, y, size: 8.3, font: reg, color: ink });
        page.drawText(t(formatTRY(ins.amount_kurus)), { x: 320, y, size: 8.3, font: reg, color: ink });
        page.drawText(t(formatTRY(ins.paid_kurus)), { x: 440, y, size: 8.3, font: reg, color: muted });
        y -= 13;
      }
    }
  } else {
    drawKeyValRow('Ödeme Planı', 'Ödeme planı ek protokolle düzenlenecektir.');
  }
  y -= 6;

  // 4. Sözleşme Maddeleri
  drawSectionTitle('4. KAYIT, İPTAL, DEVAMSIZLIK VE GENEL SÖZLEŞME ŞARTLARI');
  for (const cl of snap.clauses) {
    const lines = wrapLines(`Madde ${cl.no} - ${cl.title}: ${cl.body}`, reg, 8.3, 505, unicode);
    ensureSpace(lines.length * 11 + 6);
    for (const ln of lines) {
      page.drawText(ln, { x: 44, y, size: 8.3, font: reg, color: ink });
      y -= 11;
    }
    y -= 4;
  }

  // 5. İmza ve Hukuki Onay Ayrımı Kutusu
  ensureSpace(105);
  y -= 6;
  page.drawRectangle({ x: 36, y: y - 82, width: 523, height: 84, borderColor: lineCol, borderWidth: 1, color: rgb(0.99, 0.99, 1) });
  const modeLabel = SIGNATURE_MODES[snap.signature_mode] || snap.signature_mode;
  page.drawText(t(`Onay Durumu: ${modeLabel}`), { x: 46, y: y - 14, size: 8.5, font: bold, color: purple });
  page.drawText(
    t('Not: Veli portalı dijital teyidi ön bilgilendirme kaydıdır; hukuken geçerli sözleşme ıslak imza veya nitelikli e-imza ile tamamlanır.'),
    { x: 46, y: y - 26, size: 7.5, font: reg, color: muted }
  );

  page.drawText(t('KURUM YETKİLİSİ (Kaşe / Islak İmza)'), { x: 60, y: y - 44, size: 8.8, font: bold, color: ink });
  page.drawText(t('W Language Academy - Nilüfer / Bursa'), { x: 60, y: y - 56, size: 8, font: reg, color: muted });
  page.drawLine({ start: { x: 60, y: y - 74 }, end: { x: 240, y: y - 74 }, thickness: 0.8, color: muted });

  page.drawText(t('VELİ / ÖĞRENCİ (Ad Soyad / Islak İmza)'), { x: 335, y: y - 44, size: 8.8, font: bold, color: ink });
  page.drawText(t(snap.parent?.full_name || snap.student.full_name), { x: 335, y: y - 56, size: 8, font: reg, color: muted });
  page.drawLine({ start: { x: 335, y: y - 74 }, end: { x: 525, y: y - 74 }, thickness: 0.8, color: muted });

  return await pdfDoc.save();
}

export async function generateReportPdf(
  env: EnvBindings,
  reqUrl: string,
  params: {
    title: string;
    dateRangeLabel: string;
    columns: string[];
    rows: string[][];
    summaryItems?: Array<{ label: string; value: string }>;
  }
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const { reg, bold, unicode } = await loadFonts(pdfDoc, env, reqUrl);
  const t = (s: string) => (unicode ? String(s || '') : asciiFallback(s));

  const purple = rgb(0.357, 0.165, 0.525);
  const ink = rgb(0.12, 0.08, 0.19);
  const muted = rgb(0.42, 0.4, 0.5);

  let page = pdfDoc.addPage([841.89, 595.28]); // A4 Landscape for clean wide tables
  let y = 550;

  page.drawRectangle({ x: 32, y: y - 34, width: 778, height: 44, color: purple });
  page.drawText(t(`W LANGUAGE ACADEMY — ${params.title}`), { x: 46, y: y - 12, size: 13, font: bold, color: rgb(1, 1, 1) });
  page.drawText(t(`Tarih Aralığı: ${params.dateRangeLabel} | Oluşturulma: ${formatDateTR(new Date().toISOString())}`), {
    x: 46,
    y: y - 27,
    size: 8.5,
    font: reg,
    color: rgb(0.92, 0.89, 0.98)
  });
  y -= 52;

  if (params.summaryItems && params.summaryItems.length > 0) {
    let sx = 36;
    for (const item of params.summaryItems) {
      page.drawText(t(`${item.label}: `), { x: sx, y, size: 9, font: bold, color: muted });
      const lw = bold.widthOfTextAtSize(t(`${item.label}: `), 9);
      page.drawText(t(item.value), { x: sx + lw, y, size: 9.5, font: bold, color: purple });
      sx += lw + bold.widthOfTextAtSize(t(item.value), 9.5) + 26;
    }
    y -= 20;
  }

  const colCount = Math.max(1, params.columns.length);
  const colW = Math.floor(770 / colCount);

  const drawHeader = () => {
    page.drawRectangle({ x: 32, y: y - 15, width: 778, height: 20, color: rgb(0.95, 0.93, 0.99) });
    params.columns.forEach((col, i) => {
      page.drawText(t(col).slice(0, 24), { x: 38 + i * colW, y: y - 9, size: 8.5, font: bold, color: purple });
    });
    y -= 24;
  };

  drawHeader();

  for (const row of params.rows) {
    if (y < 42) {
      page = pdfDoc.addPage([841.89, 595.28]);
      y = 555;
      drawHeader();
    }
    row.forEach((cell, i) => {
      const maxChars = Math.max(12, Math.floor(colW / 4.6));
      page.drawText(t(cell || '-').slice(0, maxChars), { x: 38 + i * colW, y, size: 8, font: reg, color: ink });
    });
    y -= 15;
  }

  return await pdfDoc.save();
}
