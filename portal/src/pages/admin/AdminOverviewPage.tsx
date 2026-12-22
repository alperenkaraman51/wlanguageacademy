import {
  AlertTriangle,
  Clock,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  School,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTR, formatTRY, REGISTRATION_TYPES, STUDENT_STATUSES } from '../../../shared/constants';
import { apiFetch } from '../../lib/api';

export function AdminOverviewPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/admin/dashboard')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="card p-10 text-center text-sm text-slate-500">Yönetim paneli istatistikleri hesaplanıyor…</div>;
  }

  const s = data?.stats || {};
  const ch = data?.charts || {};

  const kpis = [
    { label: 'Toplam Öğrenci', value: s.total_students ?? 0, icon: GraduationCap, tone: 'bg-brand-50 text-brand-700' },
    { label: 'Aktif Öğrenci', value: s.active_students ?? 0, icon: UserCheck, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Mevcut Öğrenciler', value: s.existing_students ?? 0, icon: Users, tone: 'bg-sky-50 text-sky-700' },
    { label: 'Bu Dönem Yeni Kayıt', value: s.new_period_students ?? 0, icon: UserPlus, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Bekleyen Başvurular', value: s.pending_applications ?? 0, icon: Clock, tone: 'bg-purple-50 text-purple-700', to: '/admin/applications' },
    { label: 'Toplam Veli', value: s.total_parents ?? 0, icon: Users, tone: 'bg-indigo-50 text-indigo-700' },
    { label: 'Aktif Sınıf', value: s.active_classes ?? 0, icon: School, tone: 'bg-teal-50 text-teal-700' },
    { label: 'Bu Ay Tahsil Edilen', value: formatTRY(s.this_month_collected_kurus), icon: Wallet, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Toplam Alacak', value: formatTRY(s.total_receivable_kurus), icon: CreditCard, tone: 'bg-orange-50 text-orange-700' },
    { label: 'Gecikmiş Ödemeler', value: formatTRY(s.overdue_kurus), sub: `${s.overdue_student_count || 0} öğrenci`, icon: AlertTriangle, tone: 'bg-rose-50 text-rose-700' }
  ];

  const maxReg = Math.max(1, ...(ch.monthly_registrations || []).map((x: any) => Number(x.cnt || 0)));
  const maxCol = Math.max(1, ...(ch.monthly_collections || []).map((x: any) => Number(x.total_kurus || 0)));
  const maxProg = Math.max(1, ...(ch.program_distribution || []).map((x: any) => Number(x.cnt || 0)));

  return (
    <div className="space-y-6">
      {/* Hızlı İşlem Bandı */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-800 via-brand-600 to-brand-500 p-5 sm:p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-head text-xl sm:text-2xl font-bold">W Language Academy · Genel Bakış</h1>
          <p className="text-xs sm:text-sm text-brand-100 mt-1">
            Mevcut öğrencilerinizi doğrudan ekleyebilir, Excel şablonuyla toplu aktarabilir veya dönem tahsilatlarını yönetebilirsiniz.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link to="/admin/students?add=1" className="btn-accent text-xs py-2.5">
            <UserPlus className="h-4 w-4" /> Öğrenci Ekle
          </Link>
          <Link to="/admin/import" className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 px-3.5 py-2.5 text-xs font-semibold text-white transition">
            <FileSpreadsheet className="h-4 w-4" /> Excel'den Öğrenci Aktar
          </Link>
        </div>
      </div>

      {/* 10 KPI Kartı */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k, idx) => {
          const Icon = k.icon;
          return (
            <div key={idx} className="card p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{k.label}</span>
                <span className={`rounded-xl p-2 ${k.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3">
                <div className="font-head text-xl sm:text-2xl font-bold text-slate-900 truncate">{k.value}</div>
                {k.sub && <span className="text-[11px] font-medium text-rose-600">{k.sub}</span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* 6 Grafik Alanı */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* 1. Aylık Öğrenci Kayıtları */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-head text-base font-bold text-slate-900">Aylık Öğrenci Kayıtları</h2>
            <TrendingUp className="h-4 w-4 text-brand-600" />
          </div>
          {(ch.monthly_registrations || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">Henüz kayıt verisi bulunmuyor.</p>
          ) : (
            <div className="flex items-end gap-2 h-44 pt-4">
              {(ch.monthly_registrations || []).map((m: any) => {
                const hPct = Math.max(8, Math.round((Number(m.cnt) / maxReg) * 100));
                return (
                  <div key={m.ym} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[11px] font-bold text-brand-700">{m.cnt}</span>
                    <div className="w-full bg-brand-100 rounded-t-lg flex items-end h-28">
                      <div className="w-full bg-brand-600 rounded-t-lg transition-all" style={{ height: `${hPct}%` }} />
                    </div>
                    <span className="text-[10px] text-slate-500 truncate w-full text-center">{m.ym}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Aylık Tahsilat */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-head text-base font-bold text-slate-900">Aylık Tahsilat Grafiği (TRY)</h2>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          {(ch.monthly_collections || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">Henüz tahsilat kaydı bulunmuyor.</p>
          ) : (
            <div className="flex items-end gap-2 h-44 pt-4">
              {(ch.monthly_collections || []).map((m: any) => {
                const hPct = Math.max(8, Math.round((Number(m.total_kurus) / maxCol) * 100));
                return (
                  <div key={m.ym} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[10px] font-bold text-emerald-700 truncate">{Math.round(Number(m.total_kurus) / 100)}₺</span>
                    <div className="w-full bg-emerald-100 rounded-t-lg flex items-end h-28">
                      <div className="w-full bg-emerald-600 rounded-t-lg" style={{ height: `${hPct}%` }} />
                    </div>
                    <span className="text-[10px] text-slate-500 truncate w-full text-center">{m.ym}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Programlara Göre Öğrenci Dağılımı */}
        <div className="card">
          <h2 className="font-head text-base font-bold text-slate-900 mb-3">Eğitim Programlarına Göre Öğrenci Dağılımı</h2>
          <div className="space-y-2.5">
            {(ch.program_distribution || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">Henüz öğrenci eklenmedi.</p>
            ) : (
              (ch.program_distribution || []).map((p: any) => (
                <div key={p.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 truncate">{p.label}</span>
                    <strong className="text-slate-900">{p.cnt} öğrenci</strong>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.round((p.cnt / maxProg) * 100)}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 4, 5 & 6: Ödeme Durumu, Aktiflik Durumu ve Dönemsel Değişim */}
        <div className="card space-y-4">
          <div>
            <h2 className="font-head text-base font-bold text-slate-900 mb-2.5">Ödeme Durumu Dağılımı</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(ch.payment_status_distribution || []).map((item: any) => (
                <div key={item.label} className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                  <span className="block text-[11px] text-slate-500">{item.label}</span>
                  <strong className="font-head text-lg text-slate-900">{item.count}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 border-t border-slate-100 pt-3">
            <div>
              <h3 className="font-head text-xs font-bold uppercase text-slate-500 mb-2">Öğrenci Aktiflik Durumu</h3>
              <div className="space-y-1.5">
                {(ch.student_status_distribution || []).map((st: any) => (
                  <div key={st.status} className="flex justify-between text-xs">
                    <span className="text-slate-600">{st.label}</span>
                    <strong className="text-slate-900">{st.count}</strong>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="font-head text-xs font-bold uppercase text-slate-500 mb-2">Dönemsel Öğrenci Dağılımı</h3>
              <div className="space-y-1.5">
                {(ch.period_changes || []).map((pe: any) => (
                  <div key={pe.period_name} className="flex justify-between text-xs">
                    <span className="text-slate-600 truncate">{pe.period_name}</span>
                    <strong className="text-slate-900">{pe.cnt}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Son Öğrenciler & Son Tahsilatlar */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-head text-base font-bold text-slate-900">Son Eklenen Öğrenciler</h2>
            <Link to="/admin/students" className="text-xs font-semibold text-brand-600 hover:underline">Tümünü Gör →</Link>
          </div>
          {(data?.recent_students || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Henüz öğrenci kaydı bulunmuyor. "Öğrenci Ekle" butonuyla hemen başlayabilirsiniz.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {(data?.recent_students || []).map((st: any) => (
                <Link key={st.id} to={`/admin/students/${st.id}`} className="flex items-center justify-between py-2.5 hover:bg-slate-50 px-2 rounded-lg transition">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{st.full_name}</div>
                    <div className="text-xs text-slate-500">{st.student_no} · {st.program_name || 'Program Seçilmedi'}</div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                      {REGISTRATION_TYPES[st.registration_type as keyof typeof REGISTRATION_TYPES] || st.registration_type}
                    </span>
                    <span className="block text-[11px] text-slate-400 mt-0.5">
                      {STUDENT_STATUSES[st.status as keyof typeof STUDENT_STATUSES] || st.status}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-head text-base font-bold text-slate-900">Son Tahsilatlar</h2>
            <Link to="/admin/finance" className="text-xs font-semibold text-brand-600 hover:underline">Ödemeler →</Link>
          </div>
          {(data?.recent_payments || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Henüz tahsilat kaydı girilmedi.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {(data?.recent_payments || []).map((py: any) => (
                <div key={py.id} className="flex items-center justify-between py-2.5 px-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{py.student_name}</div>
                    <div className="text-xs text-slate-500">
                      {py.receipt_no} · {formatDateTR(py.payment_date)} {py.is_historical ? '· [Geçmiş Tahsilat]' : ''}
                    </div>
                  </div>
                  <strong className="font-head text-sm text-emerald-700">{formatTRY(py.amount_kurus)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
