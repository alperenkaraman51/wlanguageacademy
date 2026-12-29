import { Download, Eye, FileSpreadsheet, Printer, Search, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { formatDateTR, formatTRY, REGISTRATION_TYPES, STUDENT_STATUSES } from '../../../shared/constants';
import { AddStudentModal } from '../../components/AddStudentModal';
import { apiFetch } from '../../lib/api';

export function AdminStudentsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [students, setStudents] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [parents, setParents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(searchParams.get('add') === '1');
  const [inviteBanner, setInviteBanner] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    q: '',
    program_id: '',
    level: '',
    class_id: '',
    status: '',
    payment_status: '',
    registration_type: '',
    date_from: '',
    date_to: ''
  });

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState('');
  const [bulkTarget, setBulkTarget] = useState('');

  const loadData = async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    try {
      const [sRes, pRes, cRes, parRes] = await Promise.all([
        apiFetch(`/students?${qs.toString()}`),
        apiFetch('/academics/programs'),
        apiFetch('/academics/classes'),
        apiFetch('/parents')
      ]);
      setStudents(sRes.students || []);
      setPrograms(pRes.programs || []);
      setClasses(cRes.classes || []);
      setParents(parRes.parents || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [filters.program_id, filters.class_id, filters.status, filters.payment_status, filters.registration_type, filters.date_from, filters.date_to]);

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? students.map((s) => s.id) : []);
  };

  const applyBulk = async () => {
    if (!selectedIds.length || !bulkAction || !bulkTarget) return;
    const payload: Record<string, unknown> = { student_ids: selectedIds, action: bulkAction };
    if (bulkAction === 'SET_STATUS') payload.status = bulkTarget;
    if (bulkAction === 'ASSIGN_CLASS') payload.class_id = bulkTarget;
    if (bulkAction === 'ASSIGN_PROGRAM') payload.program_id = bulkTarget;
    if (bulkAction === 'LINK_PARENT') payload.parent_id = bulkTarget;

    await apiFetch('/students/bulk', { method: 'POST', json: payload });
    setSelectedIds([]);
    setBulkAction('');
    setBulkTarget('');
    loadData();
  };

  const exportExcel = () => {
    const rows = students.map((s) => ({
      'ÖĞRENCİ ADI SOYADI': s.full_name,
      'KAYIT BAŞLANGIÇ': s.first_enrollment_date ? formatDateTR(s.first_enrollment_date) : '',
      'KAYIT BİTİŞ': s.enrollment_end_date ? formatDateTR(s.enrollment_end_date) : ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows, {
      header: ['ÖĞRENCİ ADI SOYADI', 'KAYIT BAŞLANGIÇ', 'KAYIT BİTİŞ']
    });
    ws['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ÖĞRENCİLER');
    XLSX.writeFile(wb, `OGRENCILER_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const statusBadge = (st: string) => {
    const map: Record<string, string> = {
      ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      PRE_REG: 'bg-amber-50 text-amber-700 border-amber-200',
      FROZEN: 'bg-sky-50 text-sky-700 border-sky-200',
      GRADUATED: 'bg-brand-50 text-brand-700 border-brand-200',
      LEFT: 'bg-rose-50 text-rose-700 border-rose-200',
      PASSIVE: 'bg-slate-100 text-slate-600 border-slate-200'
    };
    return map[st] || 'bg-slate-100 text-slate-700';
  };

  const payBadge = (ps: string) => {
    const map: Record<string, { label: string; cls: string }> = {
      PAID: { label: 'Ödendi', cls: 'bg-emerald-50 text-emerald-700' },
      CURRENT: { label: 'Taksitli / Güncel', cls: 'bg-sky-50 text-sky-700' },
      OVERDUE: { label: 'Gecikmiş', cls: 'bg-rose-50 text-rose-700 font-bold' },
      NO_PLAN: { label: 'Plan Yok', cls: 'bg-slate-100 text-slate-500' }
    };
    return map[ps] || map.NO_PLAN;
  };

  return (
    <div className="space-y-5">
      {/* Başlık & Hızlı Ekleme */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Öğrenci Yönetimi</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Kurumdaki mevcut ve yeni tüm öğrencileri tek ekrandan yönetin ({students.length} kayıt).
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button type="button" onClick={() => setAddOpen(true)} className="btn-primary text-xs">
            <UserPlus className="h-4 w-4" /> Öğrenci Ekle
          </button>
          <Link to="/admin/import" className="btn-secondary text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel'den Öğrenci Aktar
          </Link>
          <button type="button" onClick={exportExcel} className="btn-secondary text-xs">
            <Download className="h-4 w-4" /> Excel İndir
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="h-4 w-4" /> Yazdır
          </button>
        </div>
      </div>

      {inviteBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 flex items-center justify-between gap-3">
          <div>
            <strong>Veli Davet Bağlantısı Oluşturuldu:</strong>{' '}
            <code className="rounded bg-white px-2 py-0.5">{window.location.origin}{inviteBanner}</code>
          </div>
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${inviteBanner}`)}
            className="btn-secondary py-1 px-2.5 text-xs"
          >
            Kopyala
          </button>
        </div>
      )}

      {/* Kapsamlı Filtre Çubuğu */}
      <div className="no-print card p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 flex gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                className="input pl-9"
                placeholder="Ad soyad, öğrenci no, veli adı veya telefon ara…"
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
              />
            </div>
            <button type="button" onClick={loadData} className="btn-primary px-3.5 text-xs">Ara</button>
          </div>

          <select className="input" value={filters.program_id} onChange={(e) => setFilters((f) => ({ ...f, program_id: e.target.value }))}>
            <option value="">Tüm Programlar</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <select className="input" value={filters.class_id} onChange={(e) => setFilters((f) => ({ ...f, class_id: e.target.value }))}>
            <option value="">Tüm Sınıflar</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select className="input" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Tüm Durumlar</option>
            {Object.entries(STUDENT_STATUSES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select className="input" value={filters.registration_type} onChange={(e) => setFilters((f) => ({ ...f, registration_type: e.target.value }))}>
            <option value="">Tüm Kayıt Türleri</option>
            {Object.entries(REGISTRATION_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>

          <select className="input" value={filters.payment_status} onChange={(e) => setFilters((f) => ({ ...f, payment_status: e.target.value }))}>
            <option value="">Tüm Ödeme Durumları</option>
            <option value="PAID">Borcu Yok / Ödendi</option>
            <option value="CURRENT">Düzenli Taksitli</option>
            <option value="OVERDUE">Gecikmiş Ödeme</option>
            <option value="NO_PLAN">Ödeme Planı Tanımsız</option>
          </select>

          <input
            className="input"
            placeholder="Seviye filtrele (A2, B1…)"
            value={filters.level}
            onChange={(e) => setFilters((f) => ({ ...f, level: e.target.value }))}
            onBlur={loadData}
          />

          <input type="date" className="input" title="Kayıt Tarihi Başlangıç" value={filters.date_from} onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))} />
          <input type="date" className="input" title="Kayıt Tarihi Bitiş" value={filters.date_to} onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))} />
        </div>
      </div>

      {/* Toplu İşlem Çubuğu */}
      {selectedIds.length > 0 && (
        <div className="no-print rounded-2xl border border-brand-200 bg-brand-50 p-3.5 flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-brand-800">{selectedIds.length} öğrenci seçildi:</span>
          <select
            className="input w-auto py-1.5 text-xs"
            value={bulkAction}
            onChange={(e) => {
              setBulkAction(e.target.value);
              setBulkTarget('');
            }}
          >
            <option value="">Toplu İşlem Seçin…</option>
            <option value="SET_STATUS">Durum Değiştir</option>
            <option value="ASSIGN_CLASS">Sınıf Ata</option>
            <option value="ASSIGN_PROGRAM">Program Ata</option>
            <option value="LINK_PARENT">Veli İlişkilendir</option>
          </select>

          {bulkAction === 'SET_STATUS' && (
            <select className="input w-auto py-1.5 text-xs" value={bulkTarget} onChange={(e) => setBulkTarget(e.target.value)}>
              <option value="">Durum Seçin…</option>
              {Object.entries(STUDENT_STATUSES).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          )}
          {bulkAction === 'ASSIGN_CLASS' && (
            <select className="input w-auto py-1.5 text-xs" value={bulkTarget} onChange={(e) => setBulkTarget(e.target.value)}>
              <option value="">Sınıf Seçin…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
          {bulkAction === 'ASSIGN_PROGRAM' && (
            <select className="input w-auto py-1.5 text-xs" value={bulkTarget} onChange={(e) => setBulkTarget(e.target.value)}>
              <option value="">Program Seçin…</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
          {bulkAction === 'LINK_PARENT' && (
            <select className="input w-auto py-1.5 text-xs" value={bulkTarget} onChange={(e) => setBulkTarget(e.target.value)}>
              <option value="">Veli Seçin…</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name}</option>
              ))}
            </select>
          )}

          <button type="button" onClick={applyBulk} disabled={!bulkAction || !bulkTarget} className="btn-primary py-1.5 px-3 text-xs">
            Uygula
          </button>
        </div>
      )}

      {/* Öğrenci Tablosu */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="no-print px-3.5 py-3">
                  <input
                    type="checkbox"
                    className="accent-brand-600"
                    checked={students.length > 0 && selectedIds.length === students.length}
                    onChange={(e) => toggleAll(e.target.checked)}
                  />
                </th>
                <th className="px-3.5 py-3">Öğrenci</th>
                <th className="px-3.5 py-3">Veli / Telefon</th>
                <th className="px-3.5 py-3">Program / Seviye / Sınıf</th>
                <th className="px-3.5 py-3">Kayıt Başlangıç / Bitiş</th>
                <th className="px-3.5 py-3">Ödeme / Kalan Borç</th>
                <th className="px-3.5 py-3">Durum</th>
                <th className="no-print px-3.5 py-3 text-right">Detay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-400">Öğrenci listesi yükleniyor…</td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <p className="text-sm font-semibold text-slate-700">Kayıtlı öğrenci bulunamadı.</p>
                    <p className="text-xs text-slate-500 mt-1">
                      "Öğrenci Ekle" butonuyla mevcut öğrencilerinizi tek tek veya "Excel'den Öğrenci Aktar" ile topluca ekleyebilirsiniz.
                    </p>
                  </td>
                </tr>
              ) : (
                students.map((s) => {
                  const pb = payBadge(s.payment_status);
                  const initials = `${(s.first_name || '?')[0]}${(s.last_name || '?')[0]}`.toUpperCase();
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition">
                      <td className="no-print px-3.5 py-3">
                        <input
                          type="checkbox"
                          className="accent-brand-600"
                          checked={selectedIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) => (e.target.checked ? [...prev, s.id] : prev.filter((x) => x !== s.id)))
                          }
                        />
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 font-head text-xs font-bold text-brand-700">
                            {initials}
                          </div>
                          <div>
                            <Link to={`/admin/students/${s.id}`} className="font-semibold text-slate-900 hover:text-brand-600">
                              {s.full_name}
                            </Link>
                            <div className="text-xs text-slate-500">
                              {s.student_no} · {REGISTRATION_TYPES[s.registration_type as keyof typeof REGISTRATION_TYPES] || s.registration_type}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        {s.parent_name ? (
                          <div>
                            <div className="text-xs font-semibold text-slate-800">{s.parent_name}</div>
                            <div className="text-xs text-slate-500">
                              {s.parent_phone || '-'} · {s.has_parent_account ? 'Hesaplı' : 'Hesapsız'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Veli Bağlı Değil</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="text-xs font-semibold text-slate-800">{s.program_name || '-'}</div>
                        <div className="text-xs text-slate-500">
                          {s.current_level || '-'} {s.class_name ? `· ${s.class_name}` : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-xs text-slate-600">
                        <div>
                          <span className="text-slate-400">Başlangıç:</span>{' '}
                          <strong className="text-slate-800">{formatDateTR(s.first_enrollment_date)}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400">Bitiş:</span>{' '}
                          <strong className="text-slate-700">{formatDateTR(s.enrollment_end_date)}</strong>
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] ${pb.cls}`}>{pb.label}</span>
                        <div className="text-xs font-semibold text-slate-800 mt-0.5">
                          Kalan: {formatTRY(s.remaining_debt_kurus)}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(s.status)}`}>
                          {STUDENT_STATUSES[s.status as keyof typeof STUDENT_STATUSES] || s.status}
                        </span>
                      </td>
                      <td className="no-print px-3.5 py-3 text-right">
                        <Link to={`/admin/students/${s.id}`} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-700">
                          <Eye className="h-3.5 w-3.5" /> Aç
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddStudentModal
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          searchParams.delete('add');
          setSearchParams(searchParams);
        }}
        onCreated={(id, inviteUrl) => {
          setAddOpen(false);
          if (inviteUrl) {
            setInviteBanner(inviteUrl);
            loadData();
          } else {
            navigate(`/admin/students/${id}`);
          }
        }}
      />
    </div>
  );
}
