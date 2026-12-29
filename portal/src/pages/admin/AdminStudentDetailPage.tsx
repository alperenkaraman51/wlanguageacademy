import {
  ArrowLeft,
  Award,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileCheck2,
  FilePlus2,
  FileText,
  History,
  KeyRound,
  Link2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  XCircle
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ATTENDANCE_STATUSES,
  DISCOUNT_TYPES,
  formatDateTR,
  formatTRY,
  PAYMENT_METHODS,
  REGISTRATION_TYPES,
  SIGNATURE_MODES,
  STUDENT_STATUSES
} from '../../../shared/constants';
import { apiFetch, fileToBase64 } from '../../lib/api';

const TABS = [
  { id: 'general', label: '1. Genel Bilgiler' },
  { id: 'parents', label: '2. Veli Bilgileri' },
  { id: 'history', label: '3. Eğitim Geçmişi' },
  { id: 'enrollments', label: '4. Kayıt Geçmişi' },
  { id: 'finance', label: '5. Ödeme Geçmişi' },
  { id: 'attendance', label: '6. Devam Durumu' },
  { id: 'progress', label: '7. Gelişim Raporları' },
  { id: 'contracts', label: '8. Sözleşmeler ve Belgeler' },
  { id: 'audit', label: '9. İşlem Geçmişi' }
] as const;

type TabId = (typeof TABS)[number]['id'];

const HISTORY_CATEGORIES: Record<string, string> = {
  EDUCATION: 'Eğitim Programı',
  LEVEL: 'Seviye Tamamlama',
  CLASS: 'Sınıf / Grup',
  SCHOLARSHIP: 'Burs Kaydı',
  DISCOUNT: 'İndirim Kaydı',
  ATTENDANCE: 'Devam Özeti',
  NOTE: 'Akademik Not'
};

export function AdminStudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<TabId>('general');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [inviteBanner, setInviteBanner] = useState('');

  const [data, setData] = useState<any>(null);
  const [programs, setPrograms] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [allParents, setAllParents] = useState<any[]>([]);
  const [contractVersions, setContractVersions] = useState<any[]>([]);

  // Genel Bilgiler Formu
  const [form, setForm] = useState<any>({});
  const [savingGeneral, setSavingGeneral] = useState(false);

  // Veli bağlama / yeni veli
  const [linkParentId, setLinkParentId] = useState('');
  const [linkRelation, setLinkRelation] = useState('Anne');
  const [newParent, setNewParent] = useState({
    full_name: '',
    tc_no: '',
    phone: '',
    email: '',
    occupation: '',
    address: '',
    relation_type: 'Veli',
    create_account: false,
    password: ''
  });

  // Geçmiş zaman çizelgesi ekleme
  const [histForm, setHistForm] = useState({
    record_scope: 'HISTORICAL',
    category: 'EDUCATION',
    period_label: '2024-2025 Dönemi',
    program_name: '',
    level: '',
    class_name: '',
    title: '',
    details: '',
    event_date: new Date().toISOString().slice(0, 10)
  });

  // Finans formları
  const [planForm, setPlanForm] = useState({
    title: '2026-2027 Eğitim Dönemi Planı',
    is_historical: false,
    tuition_fee_tl: '',
    book_fee_tl: '0',
    scholarship_rate: '0',
    discount_type: '',
    discount_amount_tl: '0',
    down_payment_tl: '0',
    installment_count: '8',
    first_due_date: new Date().toISOString().slice(0, 10),
    notes: ''
  });
  const [payForm, setPayForm] = useState({
    amount_tl: '',
    payment_date: new Date().toISOString().slice(0, 10),
    payment_method: 'CASH',
    payment_plan_id: '',
    opening_balance_id: '',
    is_historical: false,
    description: ''
  });
  const [obForm, setObForm] = useState({
    period_label: 'Önceki Dönemden Devreden Borç',
    amount_tl: '',
    effective_date: new Date().toISOString().slice(0, 10),
    description: ''
  });
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Devam & Gelişim
  const [attForm, setAttForm] = useState({
    lesson_date: new Date().toISOString().slice(0, 10),
    lesson_time: '10:00',
    status: 'PRESENT',
    is_historical: false,
    note: ''
  });
  const [progForm, setProgForm] = useState({
    report_date: new Date().toISOString().slice(0, 10),
    overall_level: 'B1',
    listening_score: '85',
    speaking_score: '80',
    reading_score: '85',
    writing_score: '78',
    grammar_score: '84',
    vocabulary_score: '86',
    general_evaluation: '',
    comment: ''
  });

  // Sözleşme & Belge yükleme
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [sigMode, setSigMode] = useState('WET_SIGNATURE_REQUIRED');
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('OTHER');
  const [docHistorical, setDocHistorical] = useState(false);
  const [docParentVisible, setDocParentVisible] = useState(true);
  const [docFile, setDocFile] = useState<File | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadAll = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [stuRes, prgRes, clsRes, perRes, parRes, verRes] = await Promise.all([
        apiFetch(`/students/${id}`),
        apiFetch('/academics/programs'),
        apiFetch('/academics/classes'),
        apiFetch('/academics/periods'),
        apiFetch('/parents'),
        apiFetch('/contracts/versions')
      ]);
      setData(stuRes);
      setPrograms(prgRes.programs || []);
      setClasses(clsRes.classes || []);
      setPeriods(perRes.periods || []);
      setAllParents(parRes.parents || []);
      setContractVersions(verRes.versions || []);
      if (verRes.versions?.[0]?.id && !selectedVersionId) {
        setSelectedVersionId(verRes.versions[0].id);
      }

      const s = stuRes.student;
      setForm({
        tc_no: s.tc_no || '',
        first_name: s.first_name || '',
        last_name: s.last_name || '',
        mother_name: s.mother_name || '',
        father_name: s.father_name || '',
        birth_place: s.birth_place || '',
        birth_date: s.birth_date || '',
        gender: s.gender || '',
        school_name: s.school_name || '',
        school_grade: s.school_grade || '',
        student_phone: s.student_phone || '',
        first_enrollment_date: s.first_enrollment_date || '',
        enrollment_end_date: s.enrollment_end_date || '',
        current_period_id: s.current_period_id || '',
        language: s.language || 'İngilizce',
        current_level: s.current_level || '',
        current_program_id: s.current_program_id || '',
        current_class_id: s.current_class_id || '',
        registration_type: s.registration_type || 'EXISTING',
        status: s.status || 'ACTIVE',
        notes: s.notes || ''
      });
    } catch (e: any) {
      setError(e.message || 'Öğrenci detayları yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGeneral(true);
    try {
      await apiFetch(`/students/${id}`, { method: 'PUT', json: form });
      showToast('Öğrenci bilgileri kaydedildi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleLinkExistingParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkParentId) return;
    try {
      await apiFetch(`/students/${id}/parents`, {
        method: 'POST',
        json: { parent_id: linkParentId, relation_type: linkRelation, is_primary: data.parents.length === 0 }
      });
      setLinkParentId('');
      showToast('Mevcut veli öğrenciyle ilişkilendirildi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateAndLinkParent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/parents', {
        method: 'POST',
        json: { ...newParent, student_ids: [id] }
      });
      if (res.invite_url) {
        setInviteBanner(`${window.location.origin}${res.invite_url}`);
      }
      setNewParent({
        full_name: '',
        tc_no: '',
        phone: '',
        email: '',
        occupation: '',
        address: '',
        relation_type: 'Veli',
        create_account: false,
        password: ''
      });
      showToast('Yeni veli kaydedildi ve öğrenciyle ilişkilendirildi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateAccountForParent = async (parent: any) => {
    const email = window.prompt('Veli portal giriş e-posta adresi:', parent.email || '');
    if (!email) return;
    const password = window.prompt('İsteğe bağlı başlangıç parolası (boş bırakırsanız davet bağlantısı ile veli belirler):', '') || '';
    try {
      const res = await apiFetch(`/parents/${parent.id}/create-account`, {
        method: 'POST',
        json: { email, password: password || undefined }
      });
      if (res.invite_url) {
        setInviteBanner(`${window.location.origin}${res.invite_url}`);
      }
      showToast('Veli giriş hesabı oluşturuldu.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleGenerateInviteLink = async (parentId: string) => {
    try {
      const res = await apiFetch(`/parents/${parentId}/invite-link`, { method: 'POST', json: {} });
      if (res.invite_url) {
        const full = `${window.location.origin}${res.invite_url}`;
        setInviteBanner(full);
        navigator.clipboard?.writeText(full).catch(() => {});
        showToast('Davet / şifre belirleme bağlantısı oluşturuldu ve panoya kopyalandı.');
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUnlinkParent = async (relId: string) => {
    if (!window.confirm('Bu velinin öğrenciyle ilişkisini kaldırmak istediğinize emin misiniz?')) return;
    try {
      await apiFetch(`/students/${id}/parents/${relId}`, { method: 'DELETE' });
      showToast('Veli-öğrenci ilişkisi kaldırıldı.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleAddHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/students/${id}/history`, { method: 'POST', json: histForm });
      setHistForm({ ...histForm, title: '', details: '' });
      showToast('Eğitim geçmişi zaman çizelgesine eklendi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/finance/plans', {
        method: 'POST',
        json: {
          ...planForm,
          student_id: id,
          program_id: data.student.current_program_id
        }
      });
      showToast('Ödeme planı ve taksitler oluşturuldu.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateOpeningBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/finance/opening-balances', {
        method: 'POST',
        json: { ...obForm, student_id: id }
      });
      setObForm({ ...obForm, amount_tl: '', description: '' });
      showToast('Devreden / açılış borç bakiyesi tanımlandı (tahsilat olarak sayılmaz).');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/finance/payments', {
        method: 'POST',
        json: { ...payForm, student_id: id }
      });
      setPayForm({ ...payForm, amount_tl: '', description: '' });
      showToast(payForm.is_historical ? 'Geçmiş tarihli tahsilat kaydedildi.' : 'Tahsilat başarıyla kaydedildi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCancelPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetId) return;
    try {
      await apiFetch(`/finance/payments/${cancelTargetId}/cancel`, {
        method: 'POST',
        json: { reason: cancelReason }
      });
      setCancelTargetId(null);
      setCancelReason('');
      showToast('Tahsilat silinmeden gerekçeli olarak iptal edildi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleAddAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/academics/attendance', {
        method: 'POST',
        json: {
          student_id: id,
          class_id: data.student.current_class_id,
          ...attForm
        }
      });
      setAttForm({ ...attForm, note: '' });
      showToast('Devam kaydı eklendi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleAddProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/academics/progress', {
        method: 'POST',
        json: {
          student_id: id,
          class_id: data.student.current_class_id,
          ...progForm
        }
      });
      setProgForm({ ...progForm, general_evaluation: '', comment: '' });
      showToast('Gelişim değerlendirme raporu kaydedildi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleGenerateContract = async () => {
    try {
      const res = await apiFetch('/contracts/generate', {
        method: 'POST',
        json: {
          student_id: id,
          version_id: selectedVersionId || undefined,
          signature_mode: sigMode
        }
      });
      showToast(`PDF Sözleşme (${res.contract_no}) oluşturuldu.`);
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleMarkWetSignature = async (contractId: string) => {
    try {
      await apiFetch(`/contracts/${contractId}/wet-signature`, { method: 'PUT', json: {} });
      showToast('Islak imzalı fiziksel sözleşme teslim alındı olarak işaretlendi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile || !docTitle.trim()) return;
    try {
      const base64 = await fileToBase64(docFile);
      await apiFetch('/contracts/documents', {
        method: 'POST',
        json: {
          student_id: id,
          title: docTitle.trim(),
          doc_type: docType,
          filename: docFile.name,
          mime_type: docFile.type,
          file_base64: base64,
          is_historical: docHistorical,
          is_parent_visible: docParentVisible
        }
      });
      setDocTitle('');
      setDocFile(null);
      showToast('Belge güvenli depolama alanına yüklendi.');
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div className="card py-16 text-center text-sm text-slate-500">
        Öğrenci dosyası ve geçmiş kayıtlar yükleniyor...
      </div>
    );
  }

  if (error || !data?.student) {
    return (
      <div className="card border-rose-200 bg-rose-50 text-rose-700">
        <p className="font-semibold">{error || 'Öğrenci bulunamadı.'}</p>
        <Link to="/admin/students" className="btn-secondary mt-3">
          <ArrowLeft className="h-4 w-4" /> Öğrenci Listesine Dön
        </Link>
      </div>
    );
  }

  const s = data.student;
  const fin = data.finance;
  const latestProgress = data.progress_reports?.[0];

  return (
    <div className="space-y-5">
      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
        </div>
      )}

      {inviteBanner && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs text-brand-900 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm">Veli Portalı Güvenli Davet / Parola Belirleme Bağlantısı Hazır:</div>
            <code className="mt-1 block break-all rounded bg-white px-2.5 py-1.5 text-brand-700 border border-brand-100">
              {inviteBanner}
            </code>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(inviteBanner);
              showToast('Bağlantı kopyalandı.');
            }}
            className="btn-primary text-xs py-2"
          >
            <Copy className="h-3.5 w-3.5" /> Kopyala
          </button>
        </div>
      )}

      {/* Üst Öğrenci Özet Kartı */}
      <div className="card flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link to="/admin/students" className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 font-head text-lg font-bold text-white">
            {s.first_name?.[0]}
            {s.last_name?.[0]}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-head text-xl font-bold text-slate-900">
                {s.first_name} {s.last_name}
              </h1>
              <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">{s.student_no}</span>
              <span className="rounded-lg bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                {REGISTRATION_TYPES[s.registration_type as keyof typeof REGISTRATION_TYPES] || s.registration_type}
              </span>
              <span
                className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${
                  s.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {STUDENT_STATUSES[s.status as keyof typeof STUDENT_STATUSES] || s.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Program: <strong className="text-slate-700">{s.program_name || 'Atanmadı'}</strong> · Seviye:{' '}
              <strong className="text-slate-700">{s.current_level || '-'}</strong> · Sınıf:{' '}
              <strong className="text-slate-700">{s.class_name || 'Atanmadı'}</strong> · Kayıt Başlangıç:{' '}
              <strong className="text-slate-700">{formatDateTR(s.first_enrollment_date)}</strong> · Kayıt Bitiş:{' '}
              <strong className="text-slate-700">{formatDateTR(s.enrollment_end_date)}</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 text-right">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] text-slate-500">Toplam Tahsilat</div>
            <div className="font-head text-sm font-bold text-emerald-700">{formatTRY(fin.summary.paid_total_kurus)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] text-slate-500">Kalan Borç</div>
            <div className="font-head text-sm font-bold text-rose-700">{formatTRY(fin.summary.remaining_debt_kurus)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] text-slate-500">Devam Oranı</div>
            <div className="font-head text-sm font-bold text-brand-700">
              {data.attendance.rate_percent !== null ? `%${data.attendance.rate_percent}` : '-'}
            </div>
          </div>
        </div>
      </div>

      {/* 9 Sekme Navigasyonu */}
      <div className="flex overflow-x-auto gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === t.id ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. GENEL BİLGİLER */}
      {tab === 'general' && (
        <form onSubmit={handleSaveGeneral} className="card space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-head text-base font-bold text-slate-900">Öğrenci Kimlik ve Akademik Bilgileri</h2>
              <p className="text-xs text-slate-500">T.C. Kimlik Numarası yalnızca yetkili yönetici ekranında tam görüntülenir.</p>
            </div>
            <button type="submit" disabled={savingGeneral} className="btn-primary text-xs">
              <Save className="h-4 w-4" /> {savingGeneral ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="label">Adı *</label>
              <input className="input" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </div>
            <div>
              <label className="label">Soyadı *</label>
              <input className="input" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </div>
            <div>
              <label className="label">T.C. Kimlik Numarası (11 Hane)</label>
              <input className="input" maxLength={11} value={form.tc_no} onChange={(e) => setForm({ ...form, tc_no: e.target.value })} />
            </div>
            <div>
              <label className="label">Kayıt Türü</label>
              <select className="input" value={form.registration_type} onChange={(e) => setForm({ ...form, registration_type: e.target.value })}>
                {Object.entries(REGISTRATION_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Öğrenci Durumu</label>
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {Object.entries(STUDENT_STATUSES).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Kayıt Başlangıç Tarihi</label>
              <input type="date" className="input" value={form.first_enrollment_date || ''} onChange={(e) => setForm({ ...form, first_enrollment_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Kayıt Bitiş Tarihi</label>
              <input type="date" className="input" value={form.enrollment_end_date || ''} onChange={(e) => setForm({ ...form, enrollment_end_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Anne Adı</label>
              <input className="input" value={form.mother_name} onChange={(e) => setForm({ ...form, mother_name: e.target.value })} />
            </div>
            <div>
              <label className="label">Baba Adı</label>
              <input className="input" value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} />
            </div>
            <div>
              <label className="label">Doğum Yeri</label>
              <input className="input" value={form.birth_place} onChange={(e) => setForm({ ...form, birth_place: e.target.value })} />
            </div>
            <div>
              <label className="label">Doğum Tarihi</label>
              <input type="date" className="input" value={form.birth_date || ''} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Cinsiyet</label>
              <select className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="">Belirtilmedi</option>
                <option value="Kız">Kız</option>
                <option value="Erkek">Erkek</option>
              </select>
            </div>
            <div>
              <label className="label">Öğrenci Telefonu (Opsiyonel)</label>
              <input className="input" value={form.student_phone} onChange={(e) => setForm({ ...form, student_phone: e.target.value })} />
            </div>
            <div>
              <label className="label">Öğrenim Gördüğü Okul</label>
              <input className="input" value={form.school_name} onChange={(e) => setForm({ ...form, school_name: e.target.value })} />
            </div>
            <div>
              <label className="label">Okul Sınıfı</label>
              <input className="input" placeholder="Örn: 6. Sınıf" value={form.school_grade} onChange={(e) => setForm({ ...form, school_grade: e.target.value })} />
            </div>
            <div>
              <label className="label">Mevcut Eğitim Dönemi</label>
              <select className="input" value={form.current_period_id} onChange={(e) => setForm({ ...form, current_period_id: e.target.value })}>
                <option value="">Seçiniz</option>
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Eğitim Dili</label>
              <select className="input" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                <option value="İngilizce">İngilizce</option>
                <option value="Fransızca">Fransızca</option>
              </select>
            </div>
            <div>
              <label className="label">Eğitim Programı</label>
              <select className="input" value={form.current_program_id} onChange={(e) => setForm({ ...form, current_program_id: e.target.value })}>
                <option value="">Program Seçiniz</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>{p.language} · {p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Eğitim Seviyesi</label>
              <input className="input" placeholder="Örn: Movers, B1, B2, DELF A2" value={form.current_level} onChange={(e) => setForm({ ...form, current_level: e.target.value })} />
            </div>
            <div>
              <label className="label">Mevcut Sınıf / Grup</label>
              <select className="input" value={form.current_class_id} onChange={(e) => setForm({ ...form, current_class_id: e.target.value })}>
                <option value="">Sınıf Atanmadı</option>
                {classes.map((cl) => (
                  <option key={cl.id} value={cl.id}>{cl.name} ({cl.program_name})</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Açıklamalar ve Özel Notlar</label>
              <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
        </form>
      )}

      {/* 2. VELİ BİLGİLERİ VE HESAP İLİŞKİSİ */}
      {tab === 'parents' && (
        <div className="space-y-5">
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-head text-base font-bold text-slate-900">Öğrenciye Bağlı Veliler / Yasal Temsilciler</h2>
                <p className="text-xs text-slate-500">
                  Öğrenci kaydı için aktif veli hesabı zorunlu değildir. Dilediğiniz zaman veli bilgisi ekleyebilir veya sonradan portal giriş hesabı açabilirsiniz.
                </p>
              </div>
            </div>

            {data.parents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Bu öğrenciye henüz bir veli bağlanmamış (Velisiz / hesapsız aktif öğrenci olarak yönetiliyor). Aşağıdan mevcut bir veliyi bağlayabilir veya yeni veli oluşturabilirsiniz.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.parents.map((p: any) => (
                  <div key={p.relation_id} className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-head font-bold text-slate-900">
                          {p.full_name}{' '}
                          <span className="text-xs font-semibold text-brand-600">({p.relation_type || 'Veli'})</span>
                        </div>
                        <div className="text-xs text-slate-500">
                          Tel: {p.phone || '-'} · E-posta: {p.email || '-'} · T.C.: {p.tc_no || '-'}
                        </div>
                        {p.address && <div className="text-xs text-slate-500 mt-0.5">Adres: {p.address}</div>}
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          p.user_id ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.user_id ? 'Portal Hesabı Aktif' : 'Hesapsız Veli Kaydı'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {!p.user_id ? (
                        <button
                          type="button"
                          onClick={() => handleCreateAccountForParent(p)}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          <UserCheck className="h-3.5 w-3.5" /> Veli Portal Hesabı Oluştur
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleGenerateInviteLink(p.id)}
                          className="btn-secondary py-1.5 px-3 text-xs"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Davet / Parola Bağlantısı Üret
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUnlinkParent(p.relation_id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> İlişkiyi Kaldır
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Mevcut Veli Bağla */}
            <form onSubmit={handleLinkExistingParent} className="card space-y-4">
              <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                <Link2 className="h-4 w-4 text-brand-600" /> Sistemdeki Mevcut Veliyle İlişkilendir
              </h3>
              <div>
                <label className="label">Mevcut Veli Seçin</label>
                <select className="input" required value={linkParentId} onChange={(e) => setLinkParentId(e.target.value)}>
                  <option value="">Veli Seçiniz...</option>
                  {allParents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.phone || p.email || 'İletişim yok'}) {p.has_account ? '· [Hesaplı]' : '· [Hesapsız]'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Öğrenciyle Yakınlık Derecesi</label>
                <select className="input" value={linkRelation} onChange={(e) => setLinkRelation(e.target.value)}>
                  <option value="Anne">Anne</option>
                  <option value="Baba">Baba</option>
                  <option value="Veli">Yasal Veli / Temsilci</option>
                </select>
              </div>
              <button type="submit" className="btn-primary text-xs">
                <Link2 className="h-4 w-4" /> Öğrenciye Bağla
              </button>
            </form>

            {/* Yeni Veli Ekle ve Bağla */}
            <form onSubmit={handleCreateAndLinkParent} className="card space-y-3">
              <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="h-4 w-4 text-accent-500" /> Yeni Veli Bilgisi Oluştur ve Bağla
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Veli Adı Soyadı *</label>
                  <input className="input" required value={newParent.full_name} onChange={(e) => setNewParent({ ...newParent, full_name: e.target.value })} />
                </div>
                <div>
                  <label className="label">Yakınlık</label>
                  <input className="input" value={newParent.relation_type} onChange={(e) => setNewParent({ ...newParent, relation_type: e.target.value })} />
                </div>
                <div>
                  <label className="label">Telefon</label>
                  <input className="input" value={newParent.phone} onChange={(e) => setNewParent({ ...newParent, phone: e.target.value })} />
                </div>
                <div>
                  <label className="label">E-posta</label>
                  <input type="email" className="input" value={newParent.email} onChange={(e) => setNewParent({ ...newParent, email: e.target.value })} />
                </div>
                <div>
                  <label className="label">Veli T.C. Kimlik No</label>
                  <input className="input" maxLength={11} value={newParent.tc_no} onChange={(e) => setNewParent({ ...newParent, tc_no: e.target.value })} />
                </div>
                <div>
                  <label className="label">Meslek</label>
                  <input className="input" value={newParent.occupation} onChange={(e) => setNewParent({ ...newParent, occupation: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Adres</label>
                  <input className="input" value={newParent.address} onChange={(e) => setNewParent({ ...newParent, address: e.target.value })} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={newParent.create_account}
                  onChange={(e) => setNewParent({ ...newParent, create_account: e.target.checked })}
                />
                Şimdi Veli Portalı giriş hesabı da oluştur (işaretlenmezse sadece veli bilgisi kaydedilir)
              </label>
              {newParent.create_account && (
                <div>
                  <label className="label">Başlangıç Parolası (Opsiyonel — boşsa davet linki üretilir)</label>
                  <input className="input" value={newParent.password} onChange={(e) => setNewParent({ ...newParent, password: e.target.value })} />
                </div>
              )}
              <button type="submit" className="btn-accent text-xs">
                <Plus className="h-4 w-4" /> Yeni Veliyi Kaydet ve Öğrenciye Bağla
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 3. EĞİTİM GEÇMİŞİ (Zaman Çizelgesi - Geçmiş vs Güncel Ayrı) */}
      {tab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 card space-y-4">
            <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
              <History className="h-5 w-5 text-brand-600" /> Öğrenci Eğitim ve Kurum Zaman Çizelgesi
            </h2>
            <p className="text-xs text-slate-500">
              Mevcut öğrencilerin önceki dönemlerde tamamladığı kurlar, sınıflar ve burs/indirim kayıtları güncel dönemden ayrı etiketlenir.
            </p>

            {data.history.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                Henüz geçmiş zaman çizelgesi kaydı eklenmemiş. Sağdaki formdan öğrencinin önceki dönem bilgilerini girebilirsiniz.
              </p>
            ) : (
              <div className="relative border-l-2 border-brand-200 ml-3 pl-5 space-y-4">
                {data.history.map((h: any) => (
                  <div key={h.id} className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <span
                      className={`absolute -left-[27px] top-4 h-3.5 w-3.5 rounded-full border-2 border-white ${
                        h.record_scope === 'HISTORICAL' ? 'bg-amber-500' : 'bg-brand-600'
                      }`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            h.record_scope === 'HISTORICAL'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-brand-100 text-brand-800'
                          }`}
                        >
                          {h.record_scope === 'HISTORICAL' ? 'Geçmiş Dönem Kaydı' : 'Güncel Dönem'}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {HISTORY_CATEGORIES[h.category] || h.category}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">{formatDateTR(h.event_date)}</span>
                    </div>
                    <div className="mt-1 font-head text-sm font-bold text-slate-900">{h.title}</div>
                    <div className="mt-1 text-xs text-slate-600">
                      {[h.period_label, h.program_name, h.level, h.class_name].filter(Boolean).join(' · ')}
                    </div>
                    {h.details && <p className="mt-1.5 text-xs text-slate-600">{h.details}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleAddHistory} className="card space-y-3 h-fit">
            <h3 className="font-head text-sm font-bold text-slate-900">Geçmiş / Dönem Kaydı Ekle</h3>
            <div>
              <label className="label">Kayıt Kapsamı</label>
              <select className="input" value={histForm.record_scope} onChange={(e) => setHistForm({ ...histForm, record_scope: e.target.value })}>
                <option value="HISTORICAL">Geçmiş Dönem Kaydı (Önceki Yıllar)</option>
                <option value="CURRENT">Güncel Dönem Kaydı</option>
              </select>
            </div>
            <div>
              <label className="label">Kategori</label>
              <select className="input" value={histForm.category} onChange={(e) => setHistForm({ ...histForm, category: e.target.value })}>
                {Object.entries(HISTORY_CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Başlık *</label>
              <input className="input" required placeholder="Örn: Cambridge Movers Kuru Tamamlandı" value={histForm.title} onChange={(e) => setHistForm({ ...histForm, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Dönem Etiketi</label>
                <input className="input" placeholder="2024-2025" value={histForm.period_label} onChange={(e) => setHistForm({ ...histForm, period_label: e.target.value })} />
              </div>
              <div>
                <label className="label">Tarih</label>
                <input type="date" className="input" value={histForm.event_date} onChange={(e) => setHistForm({ ...histForm, event_date: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Program Adı</label>
                <input className="input" placeholder="Young Learners" value={histForm.program_name} onChange={(e) => setHistForm({ ...histForm, program_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Seviye / Sınıf</label>
                <input className="input" placeholder="A2 / YL-2" value={histForm.level} onChange={(e) => setHistForm({ ...histForm, level: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label">Açıklama / Detay</label>
              <textarea className="input" rows={3} value={histForm.details} onChange={(e) => setHistForm({ ...histForm, details: e.target.value })} />
            </div>
            <button type="submit" className="btn-primary w-full text-xs">
              <Plus className="h-4 w-4" /> Zaman Çizelgesine Ekle
            </button>
          </form>
        </div>
      )}

      {/* 4. KAYIT GEÇMİŞİ */}
      {tab === 'enrollments' && (
        <div className="card space-y-4">
          <h2 className="font-head text-base font-bold text-slate-900">Dönemsel Kayıt Geçmişi</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Kayıt Tarihi</th>
                  <th className="py-2.5 px-3">Dönem</th>
                  <th className="py-2.5 px-3">Eğitim Programı</th>
                  <th className="py-2.5 px-3">Sınıf</th>
                  <th className="py-2.5 px-3">Seviye</th>
                  <th className="py-2.5 px-3">Kayıt Türü</th>
                  <th className="py-2.5 px-3">Kapsam</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.enrollments.map((en: any) => (
                  <tr key={en.id}>
                    <td className="py-2.5 px-3 font-medium">{formatDateTR(en.enrolled_at)}</td>
                    <td className="py-2.5 px-3">{en.period_name || '-'}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{en.program_name || '-'}</td>
                    <td className="py-2.5 px-3">{en.class_name || '-'}</td>
                    <td className="py-2.5 px-3">{en.level || '-'}</td>
                    <td className="py-2.5 px-3">
                      {REGISTRATION_TYPES[en.registration_type as keyof typeof REGISTRATION_TYPES] || en.registration_type}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${en.is_historical ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {en.is_historical ? 'Geçmiş Kayıt' : 'Güncel Kayıt'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. ÖDEME GEÇMİŞİ, ÖDEME PLANI, AÇILIŞ BAKİYESİ & TAHSİLAT */}
      {tab === 'finance' && (
        <div className="space-y-5">
          {/* Finansal Özet Kartları (Geçmiş vs Yeni Tahsilat & Devreden Borç ayrı) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="card p-4">
              <div className="text-xs text-slate-500">Net Plan Toplamı</div>
              <div className="mt-1 font-head text-lg font-bold text-slate-900">{formatTRY(fin.summary.plans_net_kurus)}</div>
            </div>
            <div className="card p-4 border-amber-200 bg-amber-50/40">
              <div className="text-xs text-amber-800">Açılış / Devreden Borç</div>
              <div className="mt-1 font-head text-lg font-bold text-amber-900">{formatTRY(fin.summary.opening_debt_kurus)}</div>
              <div className="text-[10px] text-amber-700">Tahsilat sayılmaz</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">Güncel Tahsilatlar</div>
              <div className="mt-1 font-head text-lg font-bold text-emerald-700">{formatTRY(fin.summary.current_paid_kurus)}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">Geçmiş Tahsilatlar</div>
              <div className="mt-1 font-head text-lg font-bold text-sky-700">{formatTRY(fin.summary.historical_paid_kurus)}</div>
            </div>
            <div className="card p-4 border-rose-200 bg-rose-50/40 col-span-2 lg:col-span-1">
              <div className="text-xs text-rose-800">Net Kalan Borç</div>
              <div className="mt-1 font-head text-lg font-bold text-rose-700">{formatTRY(fin.summary.remaining_debt_kurus)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Yeni Ödeme Planı Formu */}
            <form onSubmit={handleCreatePlan} className="card space-y-3">
              <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                <FilePlus2 className="h-4 w-4 text-brand-600" /> Ödeme Planı Oluştur
              </h3>
              <div>
                <label className="label">Plan Başlığı</label>
                <input className="input" value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Eğitim Ücreti (₺) *</label>
                  <input className="input" required placeholder="45000" value={planForm.tuition_fee_tl} onChange={(e) => setPlanForm({ ...planForm, tuition_fee_tl: e.target.value })} />
                </div>
                <div>
                  <label className="label">Kitap Ücreti (₺)</label>
                  <input className="input" value={planForm.book_fee_tl} onChange={(e) => setPlanForm({ ...planForm, book_fee_tl: e.target.value })} />
                </div>
                <div>
                  <label className="label">Burs Yüzdesi (%)</label>
                  <input type="number" min="0" max="100" className="input" value={planForm.scholarship_rate} onChange={(e) => setPlanForm({ ...planForm, scholarship_rate: e.target.value })} />
                </div>
                <div>
                  <label className="label">İndirim Türü</label>
                  <select className="input" value={planForm.discount_type} onChange={(e) => setPlanForm({ ...planForm, discount_type: e.target.value })}>
                    <option value="">Yok</option>
                    {Object.entries(DISCOUNT_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">İndirim Tutarı (₺)</label>
                  <input className="input" value={planForm.discount_amount_tl} onChange={(e) => setPlanForm({ ...planForm, discount_amount_tl: e.target.value })} />
                </div>
                <div>
                  <label className="label">Peşinat (₺)</label>
                  <input className="input" value={planForm.down_payment_tl} onChange={(e) => setPlanForm({ ...planForm, down_payment_tl: e.target.value })} />
                </div>
                <div>
                  <label className="label">Taksit Sayısı</label>
                  <input type="number" min="1" max="24" className="input" value={planForm.installment_count} onChange={(e) => setPlanForm({ ...planForm, installment_count: e.target.value })} />
                </div>
                <div>
                  <label className="label">İlk Taksit Tarihi</label>
                  <input type="date" className="input" value={planForm.first_due_date} onChange={(e) => setPlanForm({ ...planForm, first_due_date: e.target.value })} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={planForm.is_historical} onChange={(e) => setPlanForm({ ...planForm, is_historical: e.target.checked })} />
                Geçmiş dönem ödeme planı olarak işaretle
              </label>
              <button type="submit" className="btn-primary w-full text-xs">Planı Oluştur</button>
            </form>

            {/* Tahsilat Kaydet (Güncel veya Geçmiş Tarihli) */}
            <form onSubmit={handleRecordPayment} className="card space-y-3">
              <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-600" /> Tahsilat / Geçmiş Ödeme Kaydet
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Tutar (₺) *</label>
                  <input className="input" required placeholder="5000" value={payForm.amount_tl} onChange={(e) => setPayForm({ ...payForm, amount_tl: e.target.value })} />
                </div>
                <div>
                  <label className="label">İşlem Tarihi</label>
                  <input type="date" className="input" value={payForm.payment_date} onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label">Ödeme Yöntemi</label>
                <select className="input" value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}>
                  {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">İlgili Ödeme Planı</label>
                <select className="input" value={payForm.payment_plan_id} onChange={(e) => setPayForm({ ...payForm, payment_plan_id: e.target.value })}>
                  <option value="">Otomatik (Aktif Plan)</option>
                  {fin.plans.map((pl: any) => (
                    <option key={pl.id} value={pl.id}>{pl.plan_no} · {pl.title} ({formatTRY(pl.net_total_kurus)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Açıklama</label>
                <input className="input" placeholder="Örn: Ekim taksiti / Geçen ay nakit ödeme" value={payForm.description} onChange={(e) => setPayForm({ ...payForm, description: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 rounded-xl bg-sky-50 p-2.5 text-xs font-medium text-sky-900">
                <input type="checkbox" checked={payForm.is_historical} onChange={(e) => setPayForm({ ...payForm, is_historical: e.target.checked })} />
                Geçmiş dönem / geçmiş tarihli tahsilat (Yeni dönem aylık tahsilatına karıştırılmaz)
              </label>
              <button type="submit" className="btn-accent w-full text-xs">Tahsilatı Kaydet</button>
            </form>

            {/* Açılış / Devreden Borç Bakiyesi */}
            <form onSubmit={handleCreateOpeningBalance} className="card space-y-3">
              <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600" /> Mevcut / Devreden Borç Bakiyesi
              </h3>
              <p className="text-xs text-slate-500">
                Mevcut öğrencinin geçmişten kalan borcunu tanımlayın. Bu tutar tahsilat olarak gösterilmez; öğrencinin toplam borcuna açılış bakiyesi olarak eklenir.
              </p>
              <div>
                <label className="label">Bakiye Başlığı</label>
                <input className="input" value={obForm.period_label} onChange={(e) => setObForm({ ...obForm, period_label: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Devreden Borç (₺) *</label>
                  <input className="input" required placeholder="7500" value={obForm.amount_tl} onChange={(e) => setObForm({ ...obForm, amount_tl: e.target.value })} />
                </div>
                <div>
                  <label className="label">Geçerlilik Tarihi</label>
                  <input type="date" className="input" value={obForm.effective_date} onChange={(e) => setObForm({ ...obForm, effective_date: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label">Açıklama</label>
                <input className="input" value={obForm.description} onChange={(e) => setObForm({ ...obForm, description: e.target.value })} />
              </div>
              <button type="submit" className="btn-secondary w-full text-xs">Açılış Borç Bakiyesi Ekle</button>

              {fin.opening_balances.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Tanımlı Açılış Bakiyeleri</div>
                  {fin.opening_balances.map((ob: any) => (
                    <div key={ob.id} className="flex items-center justify-between text-xs bg-amber-50/60 rounded-lg px-2.5 py-1.5">
                      <span>{ob.period_label}</span>
                      <span className="font-bold text-amber-800">{formatTRY(ob.amount_kurus)}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>

          {/* Taksit Planları Tablosu */}
          <div className="card space-y-3">
            <h3 className="font-head text-sm font-bold text-slate-900">Taksit Çizelgesi</h3>
            {fin.installments.length === 0 ? (
              <p className="text-xs text-slate-500">Henüz ödeme planı ve taksit oluşturulmamış.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3">Taksit</th>
                      <th className="py-2 px-3">Vade Tarihi</th>
                      <th className="py-2 px-3">Taksit Tutarı</th>
                      <th className="py-2 px-3">Ödenen</th>
                      <th className="py-2 px-3">Kalan</th>
                      <th className="py-2 px-3">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fin.installments.map((ins: any) => {
                      const rem = Math.max(0, ins.amount_kurus - ins.paid_kurus);
                      return (
                        <tr key={ins.id}>
                          <td className="py-2 px-3 font-semibold">{ins.label}</td>
                          <td className="py-2 px-3">{formatDateTR(ins.due_date)}</td>
                          <td className="py-2 px-3">{formatTRY(ins.amount_kurus)}</td>
                          <td className="py-2 px-3 text-emerald-700 font-medium">{formatTRY(ins.paid_kurus)}</td>
                          <td className="py-2 px-3 text-rose-700 font-medium">{formatTRY(rem)}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                ins.status === 'PAID'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : ins.status === 'PARTIAL'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {ins.status === 'PAID' ? 'Ödendi' : ins.status === 'PARTIAL' ? 'Kısmi Ödeme' : 'Bekliyor'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Tahsilatlar ve Gerekçeli İptal */}
          <div className="card space-y-3">
            <h3 className="font-head text-sm font-bold text-slate-900">Tahsilat Hareketleri (Geçmiş ve Güncel Ayrımlı)</h3>
            {cancelTargetId && (
              <form onSubmit={handleCancelPayment} className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 space-y-2">
                <div className="text-xs font-bold text-rose-900">
                  Yanlış Tahsilatı Silmeden Gerekçeli İptal / Düzeltme İşlemi
                </div>
                <input
                  className="input"
                  required
                  minLength={4}
                  placeholder="İptal / düzeltme gerekçesini yazınız (Örn: Tutar sehven hatalı girildi, yeniden girilecek)"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary bg-rose-600 hover:bg-rose-700 text-xs py-1.5">İptali Onayla</button>
                  <button type="button" onClick={() => setCancelTargetId(null)} className="btn-secondary text-xs py-1.5">Vazgeç</button>
                </div>
              </form>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3">Makbuz No</th>
                    <th className="py-2 px-3">İşlem Tarihi</th>
                    <th className="py-2 px-3">Tutar</th>
                    <th className="py-2 px-3">Yöntem</th>
                    <th className="py-2 px-3">Kapsam</th>
                    <th className="py-2 px-3">Kaydeden</th>
                    <th className="py-2 px-3">Açıklama / Durum</th>
                    <th className="py-2 px-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fin.payments.map((py: any) => (
                    <tr key={py.id} className={py.record_status === 'CANCELLED' ? 'opacity-60 line-through bg-rose-50/30' : ''}>
                      <td className="py-2 px-3 font-mono font-semibold">{py.receipt_no}</td>
                      <td className="py-2 px-3">{formatDateTR(py.payment_date)}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">{formatTRY(py.amount_kurus)}</td>
                      <td className="py-2 px-3">{PAYMENT_METHODS[py.payment_method as keyof typeof PAYMENT_METHODS] || py.payment_method}</td>
                      <td className="py-2 px-3">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${py.is_historical ? 'bg-sky-50 text-sky-800' : 'bg-emerald-50 text-emerald-800'}`}>
                          {py.is_historical ? 'Geçmiş Tahsilat' : 'Güncel Tahsilat'}
                        </span>
                      </td>
                      <td className="py-2 px-3">{py.recorded_by_name || 'Admin'}</td>
                      <td className="py-2 px-3">
                        {py.description}
                        {py.record_status === 'CANCELLED' && (
                          <span className="ml-1 text-rose-700 font-semibold">(İptal Gerekçesi: {py.cancel_reason})</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {py.record_status === 'VALID' && (
                          <button
                            type="button"
                            onClick={() => setCancelTargetId(py.id)}
                            className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold"
                          >
                            <XCircle className="h-3.5 w-3.5" /> İptal/Düzelt
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. DEVAM DURUMU */}
      {tab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarCheck className="h-5 w-5 text-brand-600" /> Ders Bazlı Devam Kayıtları
              </h2>
              <div className="text-xs font-semibold text-slate-700">
                Toplam Ders: {data.attendance.total_lessons} · Katılım: {data.attendance.present_count} · Oran:{' '}
                <span className="text-brand-700 font-bold">
                  {data.attendance.rate_percent !== null ? `%${data.attendance.rate_percent}` : '-'}
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3">Tarih</th>
                    <th className="py-2 px-3">Saat</th>
                    <th className="py-2 px-3">Sınıf</th>
                    <th className="py-2 px-3">Durum</th>
                    <th className="py-2 px-3">Not</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.attendance.records.map((a: any) => (
                    <tr key={a.id}>
                      <td className="py-2 px-3 font-medium">{formatDateTR(a.lesson_date)}</td>
                      <td className="py-2 px-3">{a.lesson_time}</td>
                      <td className="py-2 px-3">{a.class_name || '-'}</td>
                      <td className="py-2 px-3 font-semibold">
                        {ATTENDANCE_STATUSES[a.status as keyof typeof ATTENDANCE_STATUSES] || a.status}
                      </td>
                      <td className="py-2 px-3 text-slate-500">{a.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleAddAttendance} className="card space-y-3 h-fit">
            <h3 className="font-head text-sm font-bold text-slate-900">Hızlı Yoklama Kaydı Ekle</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Tarih</label>
                <input type="date" className="input" value={attForm.lesson_date} onChange={(e) => setAttForm({ ...attForm, lesson_date: e.target.value })} />
              </div>
              <div>
                <label className="label">Ders Saati</label>
                <input className="input" placeholder="10:00 - 11:30" value={attForm.lesson_time} onChange={(e) => setAttForm({ ...attForm, lesson_time: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label">Devam Durumu</label>
              <select className="input" value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}>
                {Object.entries(ATTENDANCE_STATUSES).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Açıklama</label>
              <input className="input" value={attForm.note} onChange={(e) => setAttForm({ ...attForm, note: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={attForm.is_historical} onChange={(e) => setAttForm({ ...attForm, is_historical: e.target.checked })} />
              Geçmiş dönem devam kaydı
            </label>
            <button type="submit" className="btn-primary w-full text-xs">Yoklama Kaydet</button>
          </form>
        </div>
      )}

      {/* 7. GELİŞİM RAPORLARI */}
      {tab === 'progress' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            {latestProgress && (
              <div className="card space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-brand-600" /> Son Beceri Grafiği ({formatDateTR(latestProgress.report_date)} · Seviye: {latestProgress.overall_level})
                  </h3>
                  <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                    Genel Puan: {latestProgress.general_score}/100
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    ['Dinleme', latestProgress.listening_score],
                    ['Konuşma', latestProgress.speaking_score],
                    ['Okuma', latestProgress.reading_score],
                    ['Yazma', latestProgress.writing_score],
                    ['Dil Bilgisi', latestProgress.grammar_score],
                    ['Kelime Bilgisi', latestProgress.vocabulary_score]
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)} className="rounded-xl bg-slate-50 p-3">
                      <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1.5">
                        <span>{lbl}</span>
                        <span>%{val}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="card space-y-3">
              <h2 className="font-head text-base font-bold text-slate-900">Tüm Gelişim Değerlendirmeleri</h2>
              {data.progress_reports.length === 0 ? (
                <p className="text-xs text-slate-500">Henüz gelişim değerlendirmesi girilmemiş.</p>
              ) : (
                <div className="space-y-3">
                  {data.progress_reports.map((pr: any) => (
                    <div key={pr.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-head text-sm font-bold text-slate-900">
                          Seviye: {pr.overall_level} · Genel Skor: {pr.general_score}/100
                        </span>
                        <span className="text-xs text-slate-500">{formatDateTR(pr.report_date)}</span>
                      </div>
                      <div className="text-xs text-slate-600">
                        Dinleme: {pr.listening_score} · Konuşma: {pr.speaking_score} · Okuma: {pr.reading_score} · Yazma: {pr.writing_score} · Dil Bilgisi: {pr.grammar_score} · Kelime: {pr.vocabulary_score}
                      </div>
                      {pr.general_evaluation && <p className="text-xs font-medium text-slate-800">{pr.general_evaluation}</p>}
                      {pr.comment && <p className="text-xs text-slate-600">{pr.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleAddProgress} className="card space-y-3 h-fit">
            <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="h-4 w-4 text-accent-500" /> Yeni Gelişim Raporu Gir
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Tarih</label>
                <input type="date" className="input" value={progForm.report_date} onChange={(e) => setProgForm({ ...progForm, report_date: e.target.value })} />
              </div>
              <div>
                <label className="label">Genel Seviye *</label>
                <input className="input" required placeholder="B1 / Flyers" value={progForm.overall_level} onChange={(e) => setProgForm({ ...progForm, overall_level: e.target.value })} />
              </div>
              {[
                ['listening_score', 'Dinleme (0-100)'],
                ['speaking_score', 'Konuşma (0-100)'],
                ['reading_score', 'Okuma (0-100)'],
                ['writing_score', 'Yazma (0-100)'],
                ['grammar_score', 'Dil Bilgisi (0-100)'],
                ['vocabulary_score', 'Kelime Bilgisi (0-100)']
              ].map(([key, lbl]) => (
                <div key={key}>
                  <label className="label">{lbl}</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="input"
                    value={(progForm as any)[key]}
                    onChange={(e) => setProgForm({ ...progForm, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <div>
              <label className="label">Genel Değerlendirme</label>
              <input className="input" value={progForm.general_evaluation} onChange={(e) => setProgForm({ ...progForm, general_evaluation: e.target.value })} />
            </div>
            <div>
              <label className="label">Eğitmen / Kurum Açıklaması</label>
              <textarea className="input" rows={3} value={progForm.comment} onChange={(e) => setProgForm({ ...progForm, comment: e.target.value })} />
            </div>
            <button type="submit" className="btn-primary w-full text-xs">Raporu Kaydet</button>
          </form>
        </div>
      )}

      {/* 8. SÖZLEŞMELER VE BELGELER */}
      {tab === 'contracts' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* PDF Sözleşme Üretimi */}
            <div className="card space-y-3">
              <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-brand-600" /> Dijital Kayıt Sözleşmesi (PDF) Oluştur
              </h3>
              <p className="text-xs text-slate-500">
                Öğrencinin aktif ödeme planı, burs/indirimleri, taksit tablosu ve veli bilgileriyle kurumsal kayıt sözleşmesi PDF olarak üretilir. Dijital ön onay ile hukuken geçerli ıslak imza birbirinden ayrı takip edilir.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Sözleşme Sürümü</label>
                  <select className="input" value={selectedVersionId} onChange={(e) => setSelectedVersionId(e.target.value)}>
                    {contractVersions.map((v) => (
                      <option key={v.id} value={v.id}>{v.version_code} · {v.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">İmza Durumu</label>
                  <select className="input" value={sigMode} onChange={(e) => setSigMode(e.target.value)}>
                    <option value="WET_SIGNATURE_REQUIRED">Islak İmza Bekliyor</option>
                    <option value="WET_SIGNATURE_COMPLETED">Islak İmzalı Fiziksel Nüsha Alındı</option>
                  </select>
                </div>
              </div>
              <button type="button" onClick={handleGenerateContract} className="btn-primary text-xs">
                <FileText className="h-4 w-4" /> PDF Sözleşme Oluştur ve Öğrenci Dosyasına Kaydet
              </button>
            </div>

            {/* Belge Yükleme */}
            <form onSubmit={handleUploadDocument} className="card space-y-3">
              <h3 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                <Upload className="h-4 w-4 text-accent-500" /> Öğrenci Belgesi Yükle (PDF / JPG / PNG)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Belge Başlığı *</label>
                  <input className="input" required placeholder="Örn: İmzalı Sözleşme Tarama / Sertifika" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
                </div>
                <div>
                  <label className="label">Belge Türü</label>
                  <select className="input" value={docType} onChange={(e) => setDocType(e.target.value)}>
                    <option value="CONTRACT_PDF">İmzalı Sözleşme</option>
                    <option value="CERTIFICATE">Başarı / Dil Sertifikası</option>
                    <option value="RECEIPT">Dekont / Makbuz</option>
                    <option value="HISTORICAL">Geçmiş Dönem Belgesi</option>
                    <option value="OTHER">Diğer Belge</option>
                  </select>
                </div>
              </div>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                required
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600"
              />
              <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={docParentVisible} onChange={(e) => setDocParentVisible(e.target.checked)} />
                  Veli portalında görüntülensin
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={docHistorical} onChange={(e) => setDocHistorical(e.target.checked)} />
                  Geçmiş dönem belgesi
                </label>
              </div>
              <button type="submit" className="btn-accent text-xs">
                <Upload className="h-4 w-4" /> Belgeyi Yükle
              </button>
            </form>
          </div>

          {/* Üretilen Sözleşmeler Listesi */}
          <div className="card space-y-3">
            <h3 className="font-head text-sm font-bold text-slate-900">Kayıt Sözleşmeleri</h3>
            {data.contracts.length === 0 ? (
              <p className="text-xs text-slate-500">Henüz sözleşme üretilmemiş.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3">Sözleşme No</th>
                      <th className="py-2 px-3">Sürüm</th>
                      <th className="py-2 px-3">Tarih</th>
                      <th className="py-2 px-3">Hukuki İmza & Dijital Ön Onay Durumu</th>
                      <th className="py-2 px-3 text-right">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.contracts.map((ct: any) => (
                      <tr key={ct.id}>
                        <td className="py-2.5 px-3 font-mono font-bold">{ct.contract_no}</td>
                        <td className="py-2.5 px-3">{ct.version_code}</td>
                        <td className="py-2.5 px-3">{formatDateTR(ct.created_at)}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              ct.signature_mode === 'WET_SIGNATURE_COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : ct.signature_mode === 'DIGITAL_PRE_APPROVAL'
                                  ? 'bg-sky-50 text-sky-700'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {SIGNATURE_MODES[ct.signature_mode as keyof typeof SIGNATURE_MODES] || ct.signature_mode}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          {ct.document_id && (
                            <a
                              href={`/portal/api/contracts/documents/${ct.document_id}/download`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-brand-700 hover:bg-brand-100"
                            >
                              <Download className="h-3.5 w-3.5" /> PDF Görüntüle
                            </a>
                          )}
                          {ct.signature_mode !== 'WET_SIGNATURE_COMPLETED' && (
                            <button
                              type="button"
                              onClick={() => handleMarkWetSignature(ct.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Islak İmza Alındı
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Tüm Belgeler */}
          <div className="card space-y-3">
            <h3 className="font-head text-sm font-bold text-slate-900">Öğrenci Belgeleri Arşivi</h3>
            {data.documents.length === 0 ? (
              <p className="text-xs text-slate-500">Yüklenmiş belge bulunmuyor.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.documents.map((doc: any) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{doc.title}</div>
                      <div className="text-slate-500">
                        {doc.filename} · {formatDateTR(doc.created_at)} · {doc.is_parent_visible ? 'Veliye Açık' : 'Sadece Admin'}
                      </div>
                    </div>
                    <a
                      href={`/portal/api/contracts/documents/${doc.id}/download`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> Aç / İndir
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 9. İŞLEM GEÇMİŞİ (AUDIT LOGS) */}
      {tab === 'audit' && (
        <div className="card space-y-3">
          <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-brand-600" /> KVKK Uyumlu İşlem Geçmişi (T.C. Kimlik Verileri Maskeli)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 px-3">Tarih</th>
                  <th className="py-2 px-3">İşlem Kodu</th>
                  <th className="py-2 px-3">Yetkili</th>
                  <th className="py-2 px-3">Özet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.audit_logs.map((log: any) => (
                  <tr key={log.id}>
                    <td className="py-2 px-3 whitespace-nowrap">{formatDateTR(log.created_at)}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-brand-700">{log.action}</td>
                    <td className="py-2 px-3">{log.actor_name || log.actor_role || 'Sistem'}</td>
                    <td className="py-2 px-3 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
