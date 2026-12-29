import { BarChart3, CheckCircle2, FileSpreadsheet, FileText, KeyRound, Printer, Save, ShieldCheck, UserPlus } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatDateTR } from '../../../shared/constants';
import { PasswordInput } from '../../components/PasswordInput';
import { apiFetch } from '../../lib/api';

const REPORT_TYPES = [
  { value: 'ALL_STUDENTS', label: '1. Toplam Öğrenci Listesi' },
  { value: 'ACTIVE_STUDENTS', label: '2. Aktif Öğrenciler' },
  { value: 'EXISTING_STUDENTS', label: '3. Mevcut Öğrenciler' },
  { value: 'NEW_REGISTRATIONS', label: '4. Yeni Kayıtlar' },
  { value: 'LEFT_STUDENTS', label: '5. Öğrenci Ayrılmaları ve Dondurulanlar' },
  { value: 'PROGRAM_DISTRIBUTION', label: '6. Eğitim Programı Dağılımı' },
  { value: 'CLASS_DISTRIBUTION', label: '7. Sınıf ve Grup Dağılımı' },
  { value: 'MONTHLY_COLLECTION', label: '8. Aylık / Dönemsel Tahsilat Raporu' },
  { value: 'TOTAL_RECEIVABLES', label: '9. Toplam Alacak Raporu' },
  { value: 'OVERDUE_PAYMENTS', label: '10. Gecikmiş Ödemeler Raporu' },
  { value: 'SCHOLARSHIPS_DISCOUNTS', label: '11. Burs ve İndirim Dağılımı' },
  { value: 'ATTENDANCE_RATES', label: '12. Öğrenci Devam Oranları' },
  { value: 'PROGRESS_REPORTS', label: '13. Öğrenci Gelişim Raporları' }
];

export function AdminReportsPage() {
  const [type, setType] = useState('ALL_STUDENTS');
  const [dateFrom, setDateFrom] = useState('2022-01-01');
  const [dateTo, setDateTo] = useState('2030-12-31');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(
        `/admin/reports?type=${encodeURIComponent(type)}&date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}`
      );
      setReport(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [type, dateFrom, dateTo]);

  const exportUrl = (fmt: 'xlsx' | 'pdf') =>
    `/portal/api/admin/reports?type=${encodeURIComponent(type)}&date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}&export=${fmt}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Raporlama ve Dışa Aktarma Merkezi</h1>
          <p className="text-sm text-slate-500">
            13 kurumsal raporu tarih aralığına göre filtreleyin, Excel (.xlsx) veya Türkçe PDF olarak indirin.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <a href={exportUrl('xlsx')} className="btn-secondary text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel (.xlsx) İndir
          </a>
          <a href={exportUrl('pdf')} className="btn-primary text-xs">
            <FileText className="h-4 w-4" /> PDF Rapor İndir
          </a>
          <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="h-4 w-4" /> Yazdır
          </button>
        </div>
      </div>

      <div className="no-print card grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="label">Rapor Türü (13 Rapor)</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            {REPORT_TYPES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Başlangıç Tarihi</label>
          <input type="date" className="input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label className="label">Bitiş Tarihi</label>
          <input type="date" className="input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-brand-600" /> {report?.title || 'Rapor'}
          </h2>
          {report?.summary?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {report.summary.map((s: any) => (
                <span key={s.label} className="rounded-xl bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
                  {s.label}: <strong>{s.value}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Rapor hesaplanıyor...</div>
        ) : !report?.rows?.length ? (
          <div className="py-12 text-center text-sm text-slate-500">Seçili tarih aralığında kayıt bulunamadı.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  {report.columns.map((col: string) => (
                    <th key={col} className="py-2.5 px-3 whitespace-nowrap">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row: string[], idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-3">{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const [profile, setProfile] = useState<any>({
    name: 'W Language Academy',
    phone: '0544 473 76 93',
    secondary_phone: '0544 402 50 79',
    email: 'wlanguageacademy@gmail.com',
    address: 'Üçevler, Bayraktepe Sk. Arslan İş Merkezi No:2 Kat:5 Daire:19, 16120 Nilüfer/Bursa',
    currency: 'TRY'
  });
  const [admins, setAdmins] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [toast, setToast] = useState('');

  const [newAdmin, setNewAdmin] = useState({ full_name: '', email: '', phone: '', password: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 4000);
  };

  const load = async () => {
    const [setRes, admRes] = await Promise.all([apiFetch('/admin/settings'), apiFetch('/auth/admins')]);
    if (setRes.profile && Object.keys(setRes.profile).length) {
      setProfile(setRes.profile);
    }
    setLogs(setRes.recent_audit_logs || []);
    setAdmins(admRes.admins || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/settings', { method: 'PUT', json: profile });
      notify('Kurum ayarları kaydedildi.');
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/auth/admins', { method: 'POST', json: newAdmin });
      setNewAdmin({ full_name: '', email: '', phone: '', password: '' });
      notify('Yeni yetkili yönetici (ADMIN) hesabı oluşturuldu.');
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/auth/change-password', { method: 'POST', json: pwForm });
      setPwForm({ currentPassword: '', newPassword: '' });
      notify('Parolanız güvenli şekilde güncellendi.');
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-head text-2xl font-bold text-slate-900">Sistem Ayarları ve Güvenlik</h1>
        <p className="text-sm text-slate-500">
          Kurum iletişim bilgilerini, yetkili yönetici (ADMIN) hesaplarını ve KVKK denetim kayıtlarını yönetin. (Sistemde yalnızca ADMIN ve VELİ rolleri bulunur.)
        </p>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Kurum Profili */}
        <form onSubmit={handleSaveProfile} className="card space-y-3">
          <h2 className="font-head text-base font-bold text-slate-900">Kurum Profili (Sözleşme ve Rapor Başlığı)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Kurum Adı</label>
              <input className="input" value={profile.name || ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            </div>
            <div>
              <label className="label">Resmi E-posta</label>
              <input className="input" value={profile.email || ''} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
            </div>
            <div>
              <label className="label">Telefon 1</label>
              <input className="input" value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            </div>
            <div>
              <label className="label">Telefon 2</label>
              <input className="input" value={profile.secondary_phone || ''} onChange={(e) => setProfile({ ...profile, secondary_phone: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Kurum Adresi</label>
              <input className="input" value={profile.address || ''} onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn-primary text-xs">
            <Save className="h-4 w-4" /> Kurum Bilgilerini Kaydet
          </button>
        </form>

        {/* Parola Değiştirme */}
        <form onSubmit={handleChangePassword} className="card space-y-3">
          <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-brand-600" /> Yönetici Parolamı Güncelle
          </h2>
          <div>
            <label className="label">Mevcut Parola</label>
            <PasswordInput
              required
              autoComplete="current-password"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Yeni Parola (En az 8 karakter)</label>
            <PasswordInput
              required
              minLength={8}
              autoComplete="new-password"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-secondary text-xs">Parolayı Güncelle</button>
        </form>
      </div>

      {/* Yönetici Hesapları */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card space-y-3">
          <h2 className="font-head text-base font-bold text-slate-900">Yetkili Yönetici (ADMIN) Hesapları</h2>
          <div className="divide-y divide-slate-100">
            {admins.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-900">{a.full_name}</div>
                  <div className="text-slate-500">{a.email}</div>
                </div>
                <span className="rounded-lg bg-brand-50 px-2.5 py-1 font-bold text-brand-700">ADMIN</span>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreateAdmin} className="card space-y-3">
          <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-accent-500" /> Yeni Yönetici (ADMIN) Ekle
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Ad Soyad *</label>
              <input className="input" required value={newAdmin.full_name} onChange={(e) => setNewAdmin({ ...newAdmin, full_name: e.target.value })} />
            </div>
            <div>
              <label className="label">E-posta *</label>
              <input type="email" className="input" required value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} />
            </div>
            <div>
              <label className="label">Telefon</label>
              <input className="input" value={newAdmin.phone} onChange={(e) => setNewAdmin({ ...newAdmin, phone: e.target.value })} />
            </div>
            <div>
              <label className="label">Parola (En az 8 karakter) *</label>
              <PasswordInput minLength={8} required autoComplete="new-password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn-accent text-xs">Yönetici Hesabı Oluştur</button>
        </form>
      </div>

      {/* Son Denetim Kayıtları */}
      <div className="card space-y-3">
        <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-brand-600" /> Son Sistem İşlem Geçmişi (KVKK Kişisel Veri Maskeli)
        </h2>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 px-3">Tarih</th>
                <th className="py-2 px-3">İşlem</th>
                <th className="py-2 px-3">Kullanıcı</th>
                <th className="py-2 px-3">Özet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 px-3 whitespace-nowrap">{formatDateTR(l.created_at)}</td>
                  <td className="py-2 px-3 font-mono font-semibold text-brand-700">{l.action}</td>
                  <td className="py-2 px-3">{l.actor_name || l.actor_role || 'Sistem'}</td>
                  <td className="py-2 px-3 text-slate-700">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
