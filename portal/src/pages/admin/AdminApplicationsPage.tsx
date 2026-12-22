import { ArrowRight, CheckCircle2, ExternalLink, UserCheck, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { APPLICATION_STATUSES, formatDateTR } from '../../../shared/constants';
import { apiFetch } from '../../lib/api';

export function AdminApplicationsPage() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [convertApp, setConvertApp] = useState<any>(null);
  const [convertForm, setConvertForm] = useState({
    program_id: '',
    class_id: '',
    current_level: ''
  });

  const load = async (st = statusFilter) => {
    setLoading(true);
    try {
      const [appRes, prgRes, clsRes] = await Promise.all([
        apiFetch(`/applications${st ? `?status=${st}` : ''}`),
        apiFetch('/academics/programs'),
        apiFetch('/academics/classes')
      ]);
      setApplications(appRes.applications || []);
      setPrograms(prgRes.programs || []);
      setClasses(clsRes.classes || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleStatusChange = async (id: string, status: string) => {
    const note = status === 'REJECTED' ? window.prompt('Red / inceleme notu (opsiyonel):', '') : undefined;
    try {
      await apiFetch(`/applications/${id}/status`, {
        method: 'PUT',
        json: { status, admin_note: note }
      });
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openConvertModal = (app: any) => {
    setConvertApp(app);
    setConvertForm({
      program_id: app.selected_program_id || '',
      class_id: '',
      current_level: app.level_note || ''
    });
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertApp) return;
    try {
      const res = await apiFetch(`/applications/${convertApp.id}/convert`, {
        method: 'POST',
        json: convertForm
      });
      setConvertApp(null);
      navigate(`/admin/students/${res.student_id}`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Online Ön Kayıt Başvuruları</h1>
          <p className="text-sm text-slate-500">
            <code>/portal/register</code> üzerinden gelen başvuruları inceleyin ve tek tıkla ana öğrenci veritabanında kesin kayda dönüştürün.
          </p>
        </div>
        <a href="/portal/register" target="_blank" rel="noreferrer" className="btn-secondary text-xs">
          <ExternalLink className="h-4 w-4" /> Online Başvuru Formunu Gör
        </a>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('')}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
            !statusFilter ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Tümü
        </button>
        {Object.entries(APPLICATION_STATUSES).map(([k, v]) => (
          <button
            key={k}
            type="button"
            onClick={() => setStatusFilter(k)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              statusFilter === k ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="card">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Başvurular yükleniyor...</div>
        ) : applications.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">Bu filtrede online başvuru bulunmuyor.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Başvuru No</th>
                  <th className="py-2.5 px-3">Tarih</th>
                  <th className="py-2.5 px-3">Öğrenci Adayı</th>
                  <th className="py-2.5 px-3">Veli / İletişim</th>
                  <th className="py-2.5 px-3">Seçilen Program</th>
                  <th className="py-2.5 px-3">Durum</th>
                  <th className="py-2.5 px-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-mono font-bold text-brand-700">{a.application_no}</td>
                    <td className="py-3 px-3">{formatDateTR(a.created_at)}</td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">
                        {a.student_first_name} {a.student_last_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {[a.student_school, a.student_grade].filter(Boolean).join(' · ') || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800">{a.parent_full_name}</div>
                      <div className="text-slate-500">{a.parent_phone} {a.parent_email ? `· ${a.parent_email}` : ''}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">{a.program_name || a.selected_language}</div>
                      {a.preferred_schedule && <div className="text-[11px] text-slate-500">{a.preferred_schedule}</div>}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          a.status === 'CONVERTED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : a.status === 'REJECTED'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {APPLICATION_STATUSES[a.status as keyof typeof APPLICATION_STATUSES] || a.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                      {a.converted_student_id ? (
                        <Link
                          to={`/admin/students/${a.converted_student_id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> {a.converted_student_no || 'Öğrenci Kartı'}
                        </Link>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openConvertModal(a)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-700"
                          >
                            <UserCheck className="h-3.5 w-3.5" /> Kesin Kayda Dönüştür
                          </button>
                          {a.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(a.id, 'REVIEWING')}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700"
                            >
                              İncelemeye Al
                            </button>
                          )}
                          {a.status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(a.id, 'REJECTED')}
                              className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600"
                            >
                              Reddet
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Kesin Kayda Dönüştürme Modalı */}
      {convertApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleConvert} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-head text-lg font-bold text-slate-900">Kesin Öğrenci Kaydına Dönüştür</h2>
                <p className="text-xs text-slate-500">
                  {convertApp.application_no} · {convertApp.student_first_name} {convertApp.student_last_name}
                </p>
              </div>
              <button type="button" onClick={() => setConvertApp(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="label">Atanacak Eğitim Programı</label>
              <select
                className="input"
                value={convertForm.program_id}
                onChange={(e) => setConvertForm({ ...convertForm, program_id: e.target.value })}
              >
                <option value="">Seçiniz</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>{p.language} · {p.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Sınıf / Grup Ataması (Opsiyonel)</label>
              <select
                className="input"
                value={convertForm.class_id}
                onChange={(e) => setConvertForm({ ...convertForm, class_id: e.target.value })}
              >
                <option value="">Sonra Atanacak</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.enrolled_count}/{c.quota})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Başlangıç Seviyesi</label>
              <input
                className="input"
                placeholder="Örn: A1, Starters, B1"
                value={convertForm.current_level}
                onChange={(e) => setConvertForm({ ...convertForm, current_level: e.target.value })}
              />
            </div>

            <div className="rounded-xl bg-brand-50 p-3 text-xs text-brand-900">
              Onayladığınızda öğrenci için benzersiz kurum öğrenci numarası (<code>WLA-2026-XXXX</code>) üretilecek, veli kaydıyla eşleştirilecek ve öğrenci detay kartı açılacaktır.
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConvertApp(null)} className="btn-secondary text-xs">Vazgeç</button>
              <button type="submit" className="btn-primary text-xs">
                Kesin Kaydı Tamamla <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
