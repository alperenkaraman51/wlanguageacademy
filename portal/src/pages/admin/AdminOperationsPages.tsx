import { Award, Bell, CalendarCheck, CheckCircle2, Pin, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ATTENDANCE_STATUSES, formatDateTR } from '../../../shared/constants';
import { apiFetch } from '../../lib/api';

export function AdminAttendancePage() {
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [lessonDate, setLessonDate] = useState(new Date().toISOString().slice(0, 10));
  const [lessonTime, setLessonTime] = useState('10:00 - 12:00');
  const [statusMap, setStatusMap] = useState<Record<string, string>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');

  const load = async () => {
    const [cRes, sRes, aRes] = await Promise.all([
      apiFetch('/academics/classes'),
      apiFetch('/students?status=ACTIVE'),
      apiFetch('/academics/attendance')
    ]);
    setClasses(cRes.classes || []);
    setStudents(sRes.students || []);
    setRecords(aRes.records || []);
    if (cRes.classes?.[0]?.id && !selectedClassId) {
      setSelectedClassId(cRes.classes[0].id);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const targetStudents = selectedClassId
    ? students.filter((s) => s.current_class_id === selectedClassId)
    : students;

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStudents.length) return;
    try {
      const entries = targetStudents.map((st) => ({
        student_id: st.id,
        status: statusMap[st.id] || 'PRESENT',
        note: noteMap[st.id] || ''
      }));
      await apiFetch('/academics/attendance', {
        method: 'POST',
        json: {
          class_id: selectedClassId || null,
          lesson_date: lessonDate,
          lesson_time: lessonTime,
          entries
        }
      });
      setToast(`${entries.length} öğrenci için ders yoklaması kaydedildi.`);
      setTimeout(() => setToast(''), 4000);
      const aRes = await apiFetch('/academics/attendance');
      setRecords(aRes.records || []);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-head text-2xl font-bold text-slate-900">Devam Takibi ve Yoklama</h1>
        <p className="text-sm text-slate-500">
          Sınıf veya tüm aktif öğrenciler bazında ders devam kayıtlarını (Katıldı, Katılmadı, İzinli, Mazeretli) işleyin.
        </p>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {toast}
        </div>
      )}

      <form onSubmit={handleSaveBatch} className="card space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="label">Sınıf / Grup Seçimi</label>
            <select className="input" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
              <option value="">Tüm Aktif Öğrenciler</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.program_name})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Ders Tarihi</label>
            <input type="date" className="input" value={lessonDate} onChange={(e) => setLessonDate(e.target.value)} />
          </div>
          <div>
            <label className="label">Ders Saati</label>
            <input className="input" value={lessonTime} onChange={(e) => setLessonTime(e.target.value)} />
          </div>
          <button type="submit" disabled={!targetStudents.length} className="btn-primary text-xs">
            <CalendarCheck className="h-4 w-4" /> Yoklamayı Kaydet ({targetStudents.length})
          </button>
        </div>

        {targetStudents.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Seçili sınıfta öğrenci bulunmuyor. "Tüm Aktif Öğrenciler" seçebilir veya Sınıflar sayfasından öğrenci atayabilirsiniz.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {targetStudents.map((st) => {
              const cur = statusMap[st.id] || 'PRESENT';
              return (
                <div key={st.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 text-xs">
                  <div>
                    <span className="font-bold text-slate-900">{st.full_name}</span>{' '}
                    <span className="text-slate-500">({st.student_no})</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {Object.entries(ATTENDANCE_STATUSES).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setStatusMap({ ...statusMap, [st.id]: k })}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                          cur === k
                            ? k === 'PRESENT'
                              ? 'bg-emerald-600 text-white'
                              : k === 'ABSENT'
                                ? 'bg-rose-600 text-white'
                                : 'bg-amber-500 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                    <input
                      className="input py-1 px-2.5 text-xs w-40"
                      placeholder="Not (opsiyonel)"
                      value={noteMap[st.id] || ''}
                      onChange={(e) => setNoteMap({ ...noteMap, [st.id]: e.target.value })}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </form>

      <div className="card space-y-3">
        <h2 className="font-head text-base font-bold text-slate-900">Son Devam Kayıtları</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 px-3">Tarih / Saat</th>
                <th className="py-2 px-3">Öğrenci</th>
                <th className="py-2 px-3">Sınıf</th>
                <th className="py-2 px-3">Durum</th>
                <th className="py-2 px-3">Not</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 px-3">{formatDateTR(r.lesson_date)} · {r.lesson_time}</td>
                  <td className="py-2 px-3">
                    <Link to={`/admin/students/${r.student_id}`} className="font-bold text-brand-700 hover:underline">
                      {r.student_name}
                    </Link>
                  </td>
                  <td className="py-2 px-3">{r.class_name || '-'}</td>
                  <td className="py-2 px-3 font-semibold">
                    {ATTENDANCE_STATUSES[r.status as keyof typeof ATTENDANCE_STATUSES] || r.status}
                  </td>
                  <td className="py-2 px-3 text-slate-500">{r.note || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminProgressPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({
    student_id: '',
    report_date: new Date().toISOString().slice(0, 10),
    overall_level: 'B1',
    listening_score: '85',
    speaking_score: '80',
    reading_score: '85',
    writing_score: '78',
    grammar_score: '84',
    vocabulary_score: '88',
    general_evaluation: '',
    comment: ''
  });

  const load = async () => {
    const [sRes, pRes] = await Promise.all([apiFetch('/students'), apiFetch('/academics/progress')]);
    setStudents(sRes.students || []);
    setReports(pRes.reports || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/academics/progress', { method: 'POST', json: form });
      setForm({ ...form, general_evaluation: '', comment: '' });
      setToast('Eğitim gelişim raporu kaydedildi ve veli portalına yansıtıldı.');
      setTimeout(() => setToast(''), 4000);
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-head text-2xl font-bold text-slate-900">Eğitim Gelişim Raporları</h1>
        <p className="text-sm text-slate-500">
          Öğrencilerin Dinleme, Konuşma, Okuma, Yazma, Dil Bilgisi ve Kelime Bilgisi gelişimlerini değerlendirin.
        </p>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={handleSave} className="card space-y-3 h-fit">
          <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
            <Award className="h-5 w-5 text-accent-500" /> Yeni Gelişim Değerlendirmesi
          </h2>
          <div>
            <label className="label">Öğrenci *</label>
            <select className="input" required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })}>
              <option value="">Öğrenci Seçin...</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>{st.full_name} ({st.student_no})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Tarih</label>
              <input type="date" className="input" value={form.report_date} onChange={(e) => setForm({ ...form, report_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Genel Seviye *</label>
              <input className="input" required value={form.overall_level} onChange={(e) => setForm({ ...form, overall_level: e.target.value })} />
            </div>
            {[
              ['listening_score', 'Dinleme'],
              ['speaking_score', 'Konuşma'],
              ['reading_score', 'Okuma'],
              ['writing_score', 'Yazma'],
              ['grammar_score', 'Dil Bilgisi'],
              ['vocabulary_score', 'Kelime Bilgisi']
            ].map(([k, lbl]) => (
              <div key={k}>
                <label className="label">{lbl} (0-100)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="input"
                  value={(form as any)[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div>
            <label className="label">Genel Değerlendirme</label>
            <input className="input" value={form.general_evaluation} onChange={(e) => setForm({ ...form, general_evaluation: e.target.value })} />
          </div>
          <div>
            <label className="label">Detaylı Açıklama</label>
            <textarea className="input" rows={3} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
          </div>
          <button type="submit" className="btn-primary w-full text-xs">Gelişim Raporunu Kaydet</button>
        </form>

        <div className="lg:col-span-2 card space-y-3">
          <h2 className="font-head text-base font-bold text-slate-900">Kaydedilen Gelişim Raporları</h2>
          {reports.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">Henüz gelişim raporu bulunmuyor.</p>
          ) : (
            <div className="space-y-3">
              {reports.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link to={`/admin/students/${r.student_id}`} className="font-head text-sm font-bold text-brand-700 hover:underline">
                      {r.student_name} ({r.student_no})
                    </Link>
                    <span className="text-xs text-slate-500">
                      {formatDateTR(r.report_date)} · Seviye: <strong>{r.overall_level}</strong> · Genel: <strong>{r.general_score}/100</strong>
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Dinleme: {r.listening_score} · Konuşma: {r.speaking_score} · Okuma: {r.reading_score} · Yazma: {r.writing_score} · Dil Bilgisi: {r.grammar_score} · Kelime: {r.vocabulary_score}
                  </div>
                  {r.general_evaluation && <div className="text-xs font-semibold text-slate-800">{r.general_evaluation}</div>}
                  {r.comment && <p className="text-xs text-slate-600">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'GENEL',
    target_scope: 'ALL',
    target_id: '',
    is_pinned: false
  });

  const load = async () => {
    const [aRes, pRes, cRes] = await Promise.all([
      apiFetch('/academics/announcements'),
      apiFetch('/academics/programs'),
      apiFetch('/academics/classes')
    ]);
    setAnnouncements(aRes.announcements || []);
    setPrograms(pRes.programs || []);
    setClasses(cRes.classes || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/academics/announcements', { method: 'POST', json: form });
      setForm({ title: '', content: '', category: 'GENEL', target_scope: 'ALL', target_id: '', is_pinned: false });
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Duyuruyu silmek istediğinize emin misiniz?')) return;
    await apiFetch(`/academics/announcements/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-head text-2xl font-bold text-slate-900">Kurum ve Veli Duyuruları</h1>
        <p className="text-sm text-slate-500">
          Tüm velilere, belirli bir eğitim programına veya sınıfa özel duyuru yayınlayın.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={handlePublish} className="card space-y-3 h-fit">
          <h2 className="font-head text-base font-bold text-slate-900 flex items-center gap-2">
            <Bell className="h-5 w-5 text-brand-600" /> Yeni Duyuru Yayınla
          </h2>
          <div>
            <label className="label">Başlık *</label>
            <input className="input" required placeholder="Örn: 29 Mayıs Cambridge Sınav Başvuruları" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Kategori</label>
              <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="GENEL">Genel Duyuru</option>
                <option value="SINAV">Sınav Takvimi</option>
                <option value="AKADEMIK">Akademik Bilgilendirme</option>
                <option value="ETKINLIK">Etkinlik</option>
              </select>
            </div>
            <div>
              <label className="label">Hedef Kitle</label>
              <select className="input" value={form.target_scope} onChange={(e) => setForm({ ...form, target_scope: e.target.value, target_id: '' })}>
                <option value="ALL">Tüm Veliler</option>
                <option value="PROGRAM">Belirli Program</option>
                <option value="CLASS">Belirli Sınıf</option>
              </select>
            </div>
          </div>
          {form.target_scope === 'PROGRAM' && (
            <div>
              <label className="label">Program Seçin</label>
              <select className="input" required value={form.target_id} onChange={(e) => setForm({ ...form, target_id: e.target.value })}>
                <option value="">Seçiniz</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          )}
          {form.target_scope === 'CLASS' && (
            <div>
              <label className="label">Sınıf Seçin</label>
              <select className="input" required value={form.target_id} onChange={(e) => setForm({ ...form, target_id: e.target.value })}>
                <option value="">Seçiniz</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label">Duyuru İçeriği *</label>
            <textarea className="input" rows={4} required value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })} />
            En üstte sabitle
          </label>
          <button type="submit" className="btn-primary w-full text-xs">
            <Plus className="h-4 w-4" /> Duyuruyu Yayınla
          </button>
        </form>

        <div className="lg:col-span-2 card space-y-3">
          <h2 className="font-head text-base font-bold text-slate-900">Yayındaki Duyurular</h2>
          {announcements.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">Yayınlanmış duyuru bulunmuyor.</p>
          ) : (
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {Boolean(a.is_pinned) && <Pin className="h-3.5 w-3.5 text-accent-500" />}
                      <span className="rounded bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">{a.category}</span>
                      <h3 className="font-head text-sm font-bold text-slate-900">{a.title}</h3>
                    </div>
                    <button type="button" onClick={() => handleDelete(a.id)} className="text-rose-500 hover:text-rose-700">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 whitespace-pre-line">{a.content}</p>
                  <div className="text-[11px] text-slate-400">
                    {formatDateTR(a.published_at)} · Kapsam: {a.target_scope}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
