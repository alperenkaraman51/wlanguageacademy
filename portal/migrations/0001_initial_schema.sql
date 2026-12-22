-- ============================================================================
-- W LANGUAGE ACADEMY — ÖĞRENCİ, VELİ VE EĞİTİM YÖNETİM PLATFORMU
-- Cloudflare D1 (SQLite) İlişkisel Şema — Migration 0001
-- Roller: yalnızca ADMIN ve PARENT (TEACHER rolü bulunmaz)
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. KULLANICI HESAPLARI (Yalnızca ADMIN ve PARENT)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'PARENT')),
  is_active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. OTURUMLAR (HttpOnly cookie + CSRF)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  csrf_token TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- 3. PAROLA SIFIRLAMA & VELİ DAVET TOKENLARI
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('INVITE', 'RESET')),
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. AKADEMİK DÖNEMLER
CREATE TABLE IF NOT EXISTS academic_periods (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. EĞİTİM PROGRAMLARI (İngilizce & Fransızca)
CREATE TABLE IF NOT EXISTS programs (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('İngilizce', 'Fransızca')),
  level TEXT NOT NULL,
  age_range TEXT,
  duration_text TEXT,
  total_hours INTEGER DEFAULT 72,
  schedule_info TEXT,
  default_fee_kurus INTEGER NOT NULL DEFAULT 0,
  book_fee_kurus INTEGER NOT NULL DEFAULT 0,
  quota INTEGER NOT NULL DEFAULT 8,
  description TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 6. SINIFLAR VE GRUPLAR (Öğretmen hesabı olmadan yalnızca eğitmen adı etiketi)
CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  program_id TEXT NOT NULL REFERENCES programs(id),
  period_id TEXT REFERENCES academic_periods(id),
  level TEXT,
  instructor_label TEXT,
  quota INTEGER NOT NULL DEFAULT 8,
  schedule_text TEXT,
  room_name TEXT,
  start_date TEXT,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_classes_program ON classes(program_id);

-- 7. TOPLU AKTARIM GRUPLARI (Excel / CSV)
CREATE TABLE IF NOT EXISTS import_batches (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  total_rows INTEGER NOT NULL DEFAULT 0,
  imported_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PREVIEW' CHECK (status IN ('PREVIEW', 'COMPLETED', 'ROLLED_BACK')),
  rolled_back_at TEXT,
  rolled_back_by TEXT REFERENCES users(id),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 8. VELİ BİLGİ KARTLARI (user_id ZORUNLU DEĞİL — veli hesabı olmadan veli ve öğrenci kaydedilebilir)
CREATE TABLE IF NOT EXISTS parents (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  tc_no TEXT,
  tc_no_hash TEXT,
  phone TEXT,
  email TEXT,
  occupation TEXT,
  birth_place TEXT,
  birth_date TEXT,
  address TEXT,
  notes TEXT,
  import_batch_id TEXT REFERENCES import_batches(id),
  deleted_at TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_parents_phone ON parents(phone);
CREATE INDEX IF NOT EXISTS idx_parents_email ON parents(email);
CREATE INDEX IF NOT EXISTS idx_parents_user ON parents(user_id);

-- 9. ÖĞRENCİLER (Veli veya online başvuru olmadan doğrudan Admin tarafından aktif kaydedilebilir)
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  student_no TEXT UNIQUE NOT NULL,
  tc_no TEXT,
  tc_no_hash TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  mother_name TEXT,
  father_name TEXT,
  birth_place TEXT,
  birth_date TEXT,
  gender TEXT,
  school_name TEXT,
  school_grade TEXT,
  student_phone TEXT,
  first_enrollment_date TEXT,
  current_period_id TEXT REFERENCES academic_periods(id),
  language TEXT DEFAULT 'İngilizce',
  current_level TEXT,
  current_program_id TEXT REFERENCES programs(id),
  current_class_id TEXT REFERENCES classes(id) ON DELETE SET NULL,
  registration_type TEXT NOT NULL DEFAULT 'EXISTING' CHECK (registration_type IN ('EXISTING', 'NEW', 'PRE_REG', 'RENEWAL')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PRE_REG', 'FROZEN', 'GRADUATED', 'LEFT', 'PASSIVE')),
  photo_doc_id TEXT,
  notes TEXT,
  import_batch_id TEXT REFERENCES import_batches(id),
  deleted_at TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_students_tc_hash ON students(tc_no_hash);
CREATE INDEX IF NOT EXISTS idx_students_status ON students(status);
CREATE INDEX IF NOT EXISTS idx_students_program ON students(current_program_id);
CREATE INDEX IF NOT EXISTS idx_students_class ON students(current_class_id);
CREATE INDEX IF NOT EXISTS idx_students_name ON students(last_name, first_name);

-- 10. VELİ - ÖĞRENCİ ÇOKLU İLİŞKİ TABLOSU (1 veli -> N çocuk, 1 çocuk -> N veli/vasi)
CREATE TABLE IF NOT EXISTS parent_student_relationships (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL DEFAULT 'Veli',
  is_primary INTEGER NOT NULL DEFAULT 1,
  is_financial_responsible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (parent_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_psr_parent ON parent_student_relationships(parent_id);
CREATE INDEX IF NOT EXISTS idx_psr_student ON parent_student_relationships(student_id);

-- 11. SINIF - ÖĞRENCİ ATAMALARI
CREATE TABLE IF NOT EXISTS class_students (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (date('now')),
  left_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (class_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_class_students_class ON class_students(class_id);
CREATE INDEX IF NOT EXISTS idx_class_students_student ON class_students(student_id);

-- 12. DÖNEMSEL KAYIT GEÇMİŞİ (ENROLLMENTS)
CREATE TABLE IF NOT EXISTS enrollments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  period_id TEXT REFERENCES academic_periods(id),
  program_id TEXT REFERENCES programs(id),
  class_id TEXT REFERENCES classes(id),
  level TEXT,
  registration_type TEXT NOT NULL DEFAULT 'EXISTING',
  is_historical INTEGER NOT NULL DEFAULT 0,
  enrolled_at TEXT NOT NULL,
  completed_at TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  notes TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_id);

-- 13. ÖĞRENCİ EĞİTİM & GEÇMİŞ ZAMAN ÇİZELGESİ (Geçmiş ve güncel ayrımıyla)
CREATE TABLE IF NOT EXISTS student_history (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  record_scope TEXT NOT NULL DEFAULT 'HISTORICAL' CHECK (record_scope IN ('HISTORICAL', 'CURRENT')),
  category TEXT NOT NULL DEFAULT 'EDUCATION' CHECK (category IN ('EDUCATION', 'LEVEL', 'CLASS', 'SCHOLARSHIP', 'DISCOUNT', 'ATTENDANCE', 'NOTE')),
  period_label TEXT,
  program_name TEXT,
  level TEXT,
  class_name TEXT,
  title TEXT NOT NULL,
  details TEXT,
  event_date TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_student_history_student ON student_history(student_id);

-- 14. ONLINE KAYIT BAŞVURULARI (/portal/register -> aynı students tablosuna dönüşür)
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  application_no TEXT UNIQUE NOT NULL,
  student_first_name TEXT NOT NULL,
  student_last_name TEXT NOT NULL,
  student_tc_no TEXT,
  student_birth_date TEXT,
  student_school TEXT,
  student_grade TEXT,
  parent_full_name TEXT NOT NULL,
  parent_tc_no TEXT,
  parent_phone TEXT NOT NULL,
  parent_email TEXT,
  parent_relation TEXT DEFAULT 'Veli',
  parent_address TEXT,
  selected_language TEXT NOT NULL DEFAULT 'İngilizce',
  selected_program_id TEXT REFERENCES programs(id),
  preferred_schedule TEXT,
  level_note TEXT,
  notes TEXT,
  kvkk_approved INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'REVIEWING', 'APPROVED', 'CONVERTED', 'REJECTED')),
  converted_student_id TEXT REFERENCES students(id),
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  admin_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

-- 15. AÇILIŞ BAKİYESİ / DEVREDEN BORÇ (Tahsilat değildir, geçmişten devreden alacak olarak izlenir)
CREATE TABLE IF NOT EXISTS opening_balances (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  period_label TEXT,
  amount_kurus INTEGER NOT NULL CHECK (amount_kurus >= 0),
  paid_kurus INTEGER NOT NULL DEFAULT 0,
  effective_date TEXT NOT NULL,
  description TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  import_batch_id TEXT REFERENCES import_batches(id),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_opening_balances_student ON opening_balances(student_id);

-- 16. ÖDEME PLANLARI (Tutarlar kuruş bazında INTEGER)
CREATE TABLE IF NOT EXISTS payment_plans (
  id TEXT PRIMARY KEY,
  plan_no TEXT UNIQUE NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  period_id TEXT REFERENCES academic_periods(id),
  program_id TEXT REFERENCES programs(id),
  title TEXT NOT NULL,
  is_historical INTEGER NOT NULL DEFAULT 0,
  tuition_fee_kurus INTEGER NOT NULL DEFAULT 0,
  book_fee_kurus INTEGER NOT NULL DEFAULT 0,
  scholarship_rate REAL NOT NULL DEFAULT 0,
  scholarship_amount_kurus INTEGER NOT NULL DEFAULT 0,
  discount_type TEXT CHECK (discount_type IS NULL OR discount_type IN ('SIBLING', 'CORPORATE', 'MERIT', 'STAFF', 'TEACHER', 'OTHER')),
  discount_amount_kurus INTEGER NOT NULL DEFAULT 0,
  net_total_kurus INTEGER NOT NULL DEFAULT 0,
  down_payment_kurus INTEGER NOT NULL DEFAULT 0,
  installment_count INTEGER NOT NULL DEFAULT 1,
  first_due_date TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
  notes TEXT,
  import_batch_id TEXT REFERENCES import_batches(id),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payment_plans_student ON payment_plans(student_id);

-- 17. BURSLAR
CREATE TABLE IF NOT EXISTS scholarships (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  payment_plan_id TEXT REFERENCES payment_plans(id) ON DELETE CASCADE,
  is_historical INTEGER NOT NULL DEFAULT 0,
  period_label TEXT,
  rate_percent REAL NOT NULL DEFAULT 0,
  amount_kurus INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 18. İNDİRİMLER
CREATE TABLE IF NOT EXISTS discounts (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  payment_plan_id TEXT REFERENCES payment_plans(id) ON DELETE CASCADE,
  is_historical INTEGER NOT NULL DEFAULT 0,
  period_label TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('SIBLING', 'CORPORATE', 'MERIT', 'STAFF', 'TEACHER', 'OTHER')),
  amount_kurus INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 19. TAKSİTLER
CREATE TABLE IF NOT EXISTS installments (
  id TEXT PRIMARY KEY,
  payment_plan_id TEXT NOT NULL REFERENCES payment_plans(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  installment_no INTEGER NOT NULL,
  label TEXT,
  due_date TEXT NOT NULL,
  amount_kurus INTEGER NOT NULL,
  paid_kurus INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PARTIAL', 'PAID', 'CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_installments_plan ON installments(payment_plan_id);
CREATE INDEX IF NOT EXISTS idx_installments_student_due ON installments(student_id, due_date);

-- 20. TAHSİLATLAR (Geçmiş vs Güncel ayrımı + Silme yerine gerekçeli iptal/düzeltme)
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  receipt_no TEXT UNIQUE NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  payment_plan_id TEXT REFERENCES payment_plans(id),
  installment_id TEXT REFERENCES installments(id),
  opening_balance_id TEXT REFERENCES opening_balances(id),
  payment_date TEXT NOT NULL,
  amount_kurus INTEGER NOT NULL CHECK (amount_kurus > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('CASH', 'EFT', 'CARD', 'OTHER')),
  is_historical INTEGER NOT NULL DEFAULT 0,
  record_status TEXT NOT NULL DEFAULT 'VALID' CHECK (record_status IN ('VALID', 'CANCELLED')),
  cancel_reason TEXT,
  cancelled_by TEXT REFERENCES users(id),
  cancelled_at TEXT,
  description TEXT,
  import_batch_id TEXT REFERENCES import_batches(id),
  recorded_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payments_student ON payments(student_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);

-- 21. DEVAM TAKİBİ
CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id TEXT REFERENCES classes(id) ON DELETE SET NULL,
  lesson_date TEXT NOT NULL,
  lesson_time TEXT,
  status TEXT NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'PERMITTED', 'EXCUSED')),
  is_historical INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  recorded_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_id, lesson_date);
CREATE INDEX IF NOT EXISTS idx_attendance_class_date ON attendance(class_id, lesson_date);

-- 22. EĞİTİM GELİŞİM RAPORLARI
CREATE TABLE IF NOT EXISTS progress_reports (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id TEXT REFERENCES classes(id) ON DELETE SET NULL,
  report_date TEXT NOT NULL,
  overall_level TEXT NOT NULL,
  general_score INTEGER NOT NULL CHECK (general_score BETWEEN 0 AND 100),
  listening_score INTEGER NOT NULL CHECK (listening_score BETWEEN 0 AND 100),
  speaking_score INTEGER NOT NULL CHECK (speaking_score BETWEEN 0 AND 100),
  reading_score INTEGER NOT NULL CHECK (reading_score BETWEEN 0 AND 100),
  writing_score INTEGER NOT NULL CHECK (writing_score BETWEEN 0 AND 100),
  grammar_score INTEGER NOT NULL CHECK (grammar_score BETWEEN 0 AND 100),
  vocabulary_score INTEGER NOT NULL CHECK (vocabulary_score BETWEEN 0 AND 100),
  general_evaluation TEXT,
  comment TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_progress_student ON progress_reports(student_id, report_date);

-- 23. SÖZLEŞME ŞABLON SÜRÜMLERİ
CREATE TABLE IF NOT EXISTS contract_versions (
  id TEXT PRIMARY KEY,
  version_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  clauses_json TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 24. ÖĞRENCİ SÖZLEŞMELERİ (Dijital portal onayı vs Fiziksel ıslak imza ayrı tutulur)
CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  contract_no TEXT UNIQUE NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES parents(id) ON DELETE SET NULL,
  payment_plan_id TEXT REFERENCES payment_plans(id) ON DELETE SET NULL,
  version_id TEXT NOT NULL REFERENCES contract_versions(id),
  snapshot_json TEXT NOT NULL,
  document_id TEXT,
  signature_mode TEXT NOT NULL DEFAULT 'WET_SIGNATURE_REQUIRED' CHECK (signature_mode IN ('WET_SIGNATURE_REQUIRED', 'WET_SIGNATURE_COMPLETED', 'DIGITAL_PRE_APPROVAL')),
  digital_confirmed_at TEXT,
  digital_confirmed_by_user_id TEXT REFERENCES users(id),
  wet_signed_at TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'CANCELLED')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_contracts_student ON contracts(student_id);

-- 25. ÖĞRENCİ BELGELERİ (R2 veya güvenli veritabanı blob depolama)
CREATE TABLE IF NOT EXISTS student_documents (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  contract_id TEXT REFERENCES contracts(id) ON DELETE SET NULL,
  doc_type TEXT NOT NULL DEFAULT 'OTHER' CHECK (doc_type IN ('CONTRACT_PDF', 'IDENTITY', 'CERTIFICATE', 'RECEIPT', 'HISTORICAL', 'OTHER')),
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  storage_backend TEXT NOT NULL DEFAULT 'D1' CHECK (storage_backend IN ('R2', 'D1')),
  storage_key TEXT NOT NULL,
  is_parent_visible INTEGER NOT NULL DEFAULT 1,
  is_historical INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_student_docs_student ON student_documents(student_id);

-- R2 aktif olmadığında sıfır ek maliyetle PDF/belge saklayan güvenli ikili tablo
CREATE TABLE IF NOT EXISTS document_blobs (
  storage_key TEXT PRIMARY KEY,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 26. DUYURULAR
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'GENEL',
  target_scope TEXT NOT NULL DEFAULT 'ALL' CHECK (target_scope IN ('ALL', 'PROGRAM', 'CLASS', 'STUDENT')),
  target_id TEXT,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 27. DUYURU OKUNMA / ALICI KAYITLARI
CREATE TABLE IF NOT EXISTS announcement_recipients (
  id TEXT PRIMARY KEY,
  announcement_id TEXT NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  read_at TEXT,
  UNIQUE (announcement_id, parent_id)
);

-- 28. BİLDİRİMLER
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_url TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at);

-- 29. TOPLU AKTARIM SATIRLARI
CREATE TABLE IF NOT EXISTS import_rows (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES import_batches(id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL,
  row_status TEXT NOT NULL CHECK (row_status IN ('VALID', 'ERROR', 'DUPLICATE', 'SKIPPED', 'IMPORTED', 'ROLLED_BACK')),
  issues_json TEXT,
  normalized_json TEXT,
  created_student_id TEXT REFERENCES students(id) ON DELETE SET NULL,
  created_parent_id TEXT REFERENCES parents(id) ON DELETE SET NULL,
  created_plan_id TEXT REFERENCES payment_plans(id) ON DELETE SET NULL,
  created_payment_id TEXT REFERENCES payments(id) ON DELETE SET NULL,
  created_opening_id TEXT REFERENCES opening_balances(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_import_rows_batch ON import_rows(batch_id);

-- 30. İŞLEM GEÇMİŞİ / AUDIT LOG (T.C. No ve kişisel hassas veri loglanmaz)
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  student_id TEXT,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_student ON audit_logs(student_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

-- 31. SİSTEM AYARLARI & RATE LIMIT
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  hit_count INTEGER NOT NULL DEFAULT 1,
  window_start INTEGER NOT NULL
);

-- ============================================================================
-- VARSAYILAN KURUM VERİLERİ (SEED)
-- ============================================================================

INSERT OR IGNORE INTO academic_periods (id, name, start_date, end_date, is_current) VALUES
  ('per-2024-2025', '2024-2025 Akademik Dönemi', '2024-09-09', '2025-06-20', 0),
  ('per-2025-2026', '2025-2026 Akademik Dönemi', '2025-09-08', '2026-06-19', 0),
  ('per-2026-2027', '2026-2027 Akademik Dönemi', '2026-09-07', '2027-06-25', 1);

INSERT OR IGNORE INTO programs (id, code, name, language, level, age_range, duration_text, total_hours, schedule_info, default_fee_kurus, book_fee_kurus, quota, description) VALUES
  ('prg-en-yl', 'EN-YL', 'Young Learners (Starters · Movers · Flyers)', 'İngilizce', 'Pre-A1 / A1 / A2', '7 - 12 Yaş', '9 Ay (Akademik Dönem)', 144, 'Haftada 4-6 Saat', 4800000, 450000, 8, 'Çocuklar için oyun, drama ve konuşma odaklı Cambridge Young Learners programı.'),
  ('prg-en-teen', 'EN-TEEN', 'Teen & Exam (KET · PET · FCE · CAE)', 'İngilizce', 'A2 / B1 / B2 / C1', '13 - 17 Yaş', '9 Ay (Akademik Dönem)', 144, 'Haftada 4 Saat', 5200000, 500000, 8, 'Ortaokul ve lise öğrencileri için okul destekli uluslararası sınav ve münazara programı.'),
  ('prg-en-camb', 'EN-CAMB', 'Cambridge Preparation (Hızlandırılmış)', 'İngilizce', 'A1 - C1', '8 - 18 Yaş', '4 Ay (Sınav Dönemi)', 64, 'Haftada 4 Saat + Mock Exam', 3200000, 350000, 8, '29 Mayıs Cambridge sınav oturumuna yönelik orijinal mock denemeli hazırlık programı.'),
  ('prg-en-gen', 'EN-GEN', 'General English (Yetişkin & İş İngilizcesi)', 'İngilizce', 'A1 - C1', '18+ Yaş', '3 Ay / Kur', 72, 'Haftada 6 Saat', 3400000, 350000, 8, 'Teen & Exam çatısı altında yetişkinler için konuşma odaklı genel ve profesyonel İngilizce.'),
  ('prg-en-ielts', 'EN-IELTS', 'IELTS / TOEFL & Akademik Hazırlık', 'İngilizce', 'B1 - C2', '17+ Yaş', '3 Ay / Modül', 72, 'Haftada 6 Saat + Birebir Writing/Speaking', 4200000, 400000, 6, 'Yurt dışı üniversite kabulü ve hazırlık muafiyeti için hedef skor odaklı program.'),
  ('prg-fr-gen', 'FR-GEN', 'General French (Genel Fransızca)', 'Fransızca', 'A1 - C1', '14+ Yaş', '3 Ay (72 Saat · Esnek Tarih)', 72, 'Haftada 6 Saat', 3600000, 350000, 8, '72 saatlik 3 aylık yoğun genel ve akademik Fransızca eğitimi; başvuruya göre esnek tarihler.'),
  ('prg-fr-yds', 'FR-YDS', 'YDS Fransızca Hazırlık', 'Fransızca', 'B1 - C1', '18+ Yaş', '3 Ay (72 Saat · Esnek Tarih)', 72, 'Haftada 6 Saat', 3800000, 300000, 8, 'ÖSYM YDS / YÖKDİL Fransızca sınavlarına yönelik okuma, kelime, çeviri ve soru stratejisi.'),
  ('prg-fr-delf', 'FR-DELF', 'DELF / DALF Uluslararası Diploma Hazırlık', 'Fransızca', 'A1 - C2', '12+ Yaş', '3 Ay (72 Saat · Esnek Tarih)', 72, 'Haftada 6 Saat', 4000000, 380000, 8, 'Fransa Millî Eğitim Bakanlığı onaylı DELF-DALF sınavlarına dört beceri simülasyonlu hazırlık.');

INSERT OR IGNORE INTO contract_versions (id, version_code, title, clauses_json, is_active) VALUES (
  'cv-2026-v1',
  'WLA-SOZ-2026.1',
  'W Language Academy Eğitim Hizmeti ve Kayıt Sözleşmesi (2026-2027)',
  '[{"no":1,"title":"Taraflar ve Konu","body":"İşbu sözleşme, Üçevler Mah. Bayraktepe Sk. Arslan İş Merkezi No:2 Kat:5 Daire:19 Nilüfer/Bursa adresinde faaliyet gösteren W Language Academy ile aşağıda bilgileri yer alan Öğrenci/Veli arasında yabancı dil eğitim hizmeti sunulmasına ilişkin hak ve yükümlülükleri düzenler."},{"no":2,"title":"Eğitim Programı ve Süresi","body":"Öğrenci, seçilen dil programına ve seviye tespit sonucuna uygun butik sınıfta eğitim alır. Kurum, pedagojik gereklilik halinde sınıf ve ders saatlerinde veliyi bilgilendirerek düzenleme yapabilir."},{"no":3,"title":"Ücret, Burs, İndirim ve Ödeme Koşulları","body":"Eğitim ücreti, kitap/materyal bedeli, uygulanan burs ve indirimler ile kararlaştırılan taksit vadeleri işbu sözleşmenin ödeme tablosunda belirtildiği gibidir. Vadesinde ödenmeyen taksitler için kurum ilgili yasal haklarını saklı tutar."},{"no":4,"title":"Devam Zorunluluğu ve Telafi","body":"Öğrencinin derslere düzenli katılımı esastır. Mazeretli devamsızlıklarda kurumun belirlediği Speaking Lab veya telafi saatleri kapsamında destek sağlanır; mazeretsiz devamsızlık ücret iadesi doğurmaz."},{"no":5,"title":"Kayıt İptali ve Ücret İadesi Koşulları","body":"Eğitim başlamadan önce yapılan yazılı iptal başvurularında varsa kullanılan materyal bedeli düşülerek mevzuat çerçevesinde iade yapılır. Eğitim başladıktan sonraki ayrılmalarda işlenen ders saati, materyal bedeli ve ilgili mevzuatta öngörülen kesinti oranı uygulanarak mahsuplaşma yapılır."},{"no":6,"title":"KVKK ve Kişisel Verilerin Korunması","body":"Öğrenci ve veliye ait kişisel veriler, 6698 sayılı KVKK kapsamında yalnızca eğitim, ölçme-değerlendirme, sınav başvurusu, finansal takip ve yasal yükümlülüklerin yerine getirilmesi amacıyla işlenir."},{"no":7,"title":"Onay ve İmza Türü","body":"Veli portalı üzerinden verilen dijital onay ön bilgilendirme/teyit niteliğinde olup, hukuken geçerli kesin sözleşme kurumdaki ıslak imzalı nüsha veya 5070 sayılı Kanun kapsamındaki nitelikli elektronik imza ile tamamlanır."}]',
  1
);

INSERT OR IGNORE INTO system_settings (key, value_json) VALUES
  ('academy_profile', '{"name":"W Language Academy","phone":"0544 473 76 93","phone2":"0544 402 50 79","email":"wlanguageacademy@gmail.com","address":"Üçevler Mah., Bayraktepe Sk. Arslan İş Merkezi No:2 Kat:5 Daire:19, 16120 Nilüfer / Bursa","currency":"TRY","dateFormat":"DD.MM.YYYY"}');
