export const REGISTRATION_TYPES = {
  EXISTING: 'Mevcut Öğrenci',
  NEW: 'Yeni Öğrenci',
  PRE_REG: 'Ön Kayıt Başvurusu',
  RENEWAL: 'Yenileme Kaydı'
} as const;

export const STUDENT_STATUSES = {
  ACTIVE: 'Aktif',
  PRE_REG: 'Ön Kayıt',
  FROZEN: 'Dondurulmuş',
  GRADUATED: 'Mezun',
  LEFT: 'Ayrılmış',
  PASSIVE: 'Pasif'
} as const;

export const DISCOUNT_TYPES = {
  SIBLING: 'Kardeş',
  CORPORATE: 'Kurumsal',
  MERIT: 'Başarı',
  STAFF: 'Personel',
  TEACHER: 'Öğretmen',
  OTHER: 'Diğer'
} as const;

export const PAYMENT_METHODS = {
  CASH: 'Nakit',
  EFT: 'EFT/Havale',
  CARD: 'Kredi Kartı',
  OTHER: 'Diğer'
} as const;

export const ATTENDANCE_STATUSES = {
  PRESENT: 'Katıldı',
  ABSENT: 'Katılmadı',
  PERMITTED: 'İzinli',
  EXCUSED: 'Mazeretli'
} as const;

export const APPLICATION_STATUSES = {
  PENDING: 'Beklemede',
  REVIEWING: 'İnceleniyor',
  APPROVED: 'Onaylandı',
  CONVERTED: 'Kesin Kayda Dönüştürüldü',
  REJECTED: 'Reddedildi'
} as const;

export const SIGNATURE_MODES = {
  WET_SIGNATURE_REQUIRED: 'Islak İmza Bekliyor',
  WET_SIGNATURE_COMPLETED: 'Islak İmzalı Nüsha Alındı (Hukuken Geçerli)',
  DIGITAL_PRE_APPROVAL: 'Veli Portalı Dijital Ön Onayı (Islak İmza Ayrıdır)'
} as const;

const tryFormatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export function formatTRY(kurus: number | null | undefined): string {
  const val = typeof kurus === 'number' && Number.isFinite(kurus) ? kurus / 100 : 0;
  return tryFormatter.format(val);
}

export function tlToKurus(input: string | number | null | undefined): number {
  if (input === null || input === undefined || input === '') return 0;
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) : 0;
  let s = String(input).trim().replace(/[₺\sTRYtry]/g, '');
  if (!s) return 0;
  // Handle Turkish "12.500,50" vs standard "12500.50"
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function kurusToTLInput(kurus: number | null | undefined): string {
  if (!kurus) return '0';
  return (kurus / 100).toFixed(2).replace(/\.00$/, '');
}

/** ISO "YYYY-MM-DD" veya datetime -> "GG.AA.YYYY" */
export function formatDateTR(iso: string | null | undefined): string {
  if (!iso) return '-';
  const clean = String(iso).trim();
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  const tr = clean.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  if (tr) return `${tr[1]}.${tr[2]}.${tr[3]}`;
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return clean;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${d.getUTCFullYear()}`;
}

/** Türkçe büyük/küçük harf duyarlı küçük harfe çevirme (İ->i, I->ı) */
export function trLower(s: string | null | undefined): string {
  return String(s || '').toLocaleLowerCase('tr-TR').trim().replace(/\s+/g, ' ');
}

/** "YAĞMUR ECE ZENGİN" -> { first_name: "YAĞMUR ECE", last_name: "ZENGİN" } */
export function splitFullNameTR(raw: string | null | undefined): { first_name: string; last_name: string } {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { first_name: '', last_name: '' };
  const parts = clean.split(' ');
  if (parts.length === 1) return { first_name: parts[0], last_name: '-' };
  const last = parts.pop() || '';
  return { first_name: parts.join(' '), last_name: last };
}

const EN_MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
  oca: '01', şub: '02', sub: '02', nis: '04', mayıs: '05', haz: '06',
  tem: '07', ağu: '08', agu: '08', eyl: '09', eki: '10', kas: '11', ara: '12'
};

/** "GG.AA.YYYY", "GG/AA/YYYY", "YYYY-MM-DD", "15-Jun-26" veya Excel seri gün numarası -> "YYYY-MM-DD" */
export function normalizeDateISO(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && raw > 10000 && raw < 90000) {
    // Excel serial date (days since 1899-12-30)
    const utcDays = Math.floor(raw - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{5}$/.test(s)) {
    const num = Number(s);
    if (num > 10000 && num < 90000) {
      const d = new Date(Math.floor(num - 25569) * 86400 * 1000);
      return d.toISOString().slice(0, 10);
    }
  }
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const tr = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (tr) return `${tr[3]}-${tr[2].padStart(2, '0')}-${tr[1].padStart(2, '0')}`;
  // "15-Jun-26" veya "18-Dec-2027"
  const monMatch = s.match(/^(\d{1,2})[\s./-]+([A-Za-zÇĞİÖŞÜçğıöşü]{3,})[\s./-]+(\d{2,4})$/);
  if (monMatch) {
    const mm = EN_MONTHS[monMatch[2].toLowerCase().slice(0, 3)];
    if (mm) {
      const yr = monMatch[3].length === 2 ? `20${monMatch[3]}` : monMatch[3];
      return `${yr}-${mm}-${monMatch[1].padStart(2, '0')}`;
    }
  }
  // Excel ABD kısa tarih "1/18/26" veya Türk kısa tarih "18.01.26"
  const shortYr = s.match(/^(\d{1,2})([./-])(\d{1,2})\2(\d{2})$/);
  if (shortYr) {
    const a = Number(shortYr[1]);
    const b = Number(shortYr[3]);
    const yr = `20${shortYr[4]}`;
    if (shortYr[2] === '/' && b > 12 && a <= 12) {
      return `${yr}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`;
    }
    return `${yr}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}`;
  }
  return null;
}

export function maskTcNo(tc: string | null | undefined): string {
  if (!tc) return '-';
  const clean = String(tc).replace(/\D/g, '');
  if (clean.length < 5) return '***';
  return `${clean.slice(0, 2)}*******${clean.slice(-2)}`;
}

export function validateTcNoFormat(tc: string | null | undefined): { valid: boolean; cleaned: string | null; reason?: string } {
  if (!tc || !String(tc).trim()) return { valid: true, cleaned: null };
  const c = String(tc).trim().replace(/\s+/g, '');
  if (!/^\d{11}$/.test(c)) {
    return { valid: false, cleaned: c, reason: 'T.C. Kimlik Numarası 11 haneli rakamlardan oluşmalıdır.' };
  }
  if (c[0] === '0') {
    return { valid: false, cleaned: c, reason: 'T.C. Kimlik Numarası 0 ile başlayamaz.' };
  }
  const d = c.split('').map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  const d10 = ((odd * 7 - even) % 10 + 10) % 10;
  const d11 = (d.slice(0, 10).reduce((a, b) => a + b, 0)) % 10;
  if (d[9] !== d10 || d[10] !== d11) {
    return { valid: false, cleaned: c, reason: 'T.C. Kimlik Numarası doğrulama algoritmasıyla eşleşmiyor.' };
  }
  return { valid: true, cleaned: c };
}

export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && digits.startsWith('5')) return '0' + digits;
  if (digits.length === 12 && digits.startsWith('90')) return '0' + digits.slice(2);
  return digits;
}
