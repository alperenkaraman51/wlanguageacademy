import { BookOpen, Edit3, Plus, School, Trash2, UserPlus, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatDateTR, formatTRY, kurusToTLInput } from '../../../shared/constants';
import { apiFetch } from '../../lib/api';

export function AdminProgramsPage() {
  const [programs, setPrograms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    language: 'İngilizce',
    level: 'A1 - C1',
    age_range: '7-17 Yaş / Yetişkin',
    duration_text: '3 Ay / 72 Saat',
    total_hours: '72',
    schedule_info: 'Hafta içi veya Hafta sonu esnek gruplar',
    default_fee_tl: '36000',
    book_fee_tl: '3500',
    quota: '8',
    description: '',
    is_active: true
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/academics/programs');
      setPrograms(res.programs || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      language: 'İngilizce',
      level: 'A1 - C1',
      age_range: '',
      duration_text: '3 Ay / 72 Saat',
      total_hours: '72',
      schedule_info: '',
      default_fee_tl: '36000',
      book_fee_tl: '3500',
      quota: '8',
      description: '',
      is_active: true
    });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      code: p.code || '',
      name: p.name || '',
      language: p.language || 'İngilizce',
      level: p.level || '',
      age_range: p.age_range || '',
      duration_text: p.duration_text || '',
      total_hours: String(p.total_hours || 72),
      schedule_info: p.schedule_info || '',
      default_fee_tl: kurusToTLInput(p.default_fee_kurus),
      book_fee_tl: kurusToTLInput(p.book_fee_kurus),
      quota: String(p.quota || 8),
      description: p.description || '',
      is_active: Boolean(p.is_active)
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/academics/programs/${editing.id}`, { method: 'PUT', json: form });
      } else {
        await apiFetch('/academics/programs', { method: 'POST', json: form });
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Eğitim Programları</h1>
          <p className="text-sm text-slate-500">
            İngilizce (Young Learners, Teen & Exam, Cambridge, General English, IELTS/TOEFL) ve Fransızca (General French, YDS Fransızca, DELF/DALF) programlarını yönetin.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary text-xs">
          <Plus className="h-4 w-4" /> Yeni Eğitim Programı
        </button>
      </div>

      {loading ? (
        <div className="card py-12 text-center text-sm text-slate-500">Programlar yükleniyor...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {programs.map((p) => (
            <div key={p.id} className="card flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                      p.language === 'Fransızca' ? 'bg-accent-50 text-accent-700' : 'bg-brand-50 text-brand-700'
                    }`}
                  >
                    {p.language}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">{p.code}</span>
                </div>
                <h3 className="mt-2 font-head text-base font-bold text-slate-900">{p.name}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Seviye: <strong>{p.level}</strong> · Süre: <strong>{p.duration_text || `${p.total_hours} Saat`}</strong>
                </p>
                {p.age_range && <p className="text-xs text-slate-500">Yaş Grubu: {p.age_range}</p>}
                {p.description && <p className="mt-2 text-xs text-slate-600 line-clamp-2">{p.description}</p>}
              </div>

              <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-900">
                    {formatTRY(p.default_fee_kurus)}{' '}
                    <span className="font-normal text-slate-500">+ Kitap {formatTRY(p.book_fee_kurus)}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Aktif Öğrenci: <strong>{p.active_student_count || 0}</strong> · Sınıf: <strong>{p.active_class_count || 0}</strong> · Kontenjan: {p.quota}
                  </div>
                </div>
                <button type="button" onClick={() => openEdit(p)} className="btn-secondary py-1.5 px-3 text-xs">
                  <Edit3 className="h-3.5 w-3.5" /> Düzenle
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSave} className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-head text-lg font-bold text-slate-900">
                {editing ? 'Eğitim Programını Düzenle' : 'Yeni Eğitim Programı Oluştur'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Program Adı *</label>
                <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="label">Eğitim Dili</label>
                <select className="input" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                  <option value="İngilizce">İngilizce</option>
                  <option value="Fransızca">Fransızca</option>
                </select>
              </div>
              <div>
                <label className="label">Seviye Aralığı</label>
                <input className="input" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} />
              </div>
              <div>
                <label className="label">Yaş Aralığı</label>
                <input className="input" value={form.age_range} onChange={(e) => setForm({ ...form, age_range: e.target.value })} />
              </div>
              <div>
                <label className="label">Eğitim Süresi Metni</label>
                <input className="input" placeholder="3 Ay / 72 Saat" value={form.duration_text} onChange={(e) => setForm({ ...form, duration_text: e.target.value })} />
              </div>
              <div>
                <label className="label">Toplam Ders Saati</label>
                <input type="number" className="input" value={form.total_hours} onChange={(e) => setForm({ ...form, total_hours: e.target.value })} />
              </div>
              <div>
                <label className="label">Varsayılan Eğitim Ücreti (₺)</label>
                <input className="input" value={form.default_fee_tl} onChange={(e) => setForm({ ...form, default_fee_tl: e.target.value })} />
              </div>
              <div>
                <label className="label">Varsayılan Kitap Ücreti (₺)</label>
                <input className="input" value={form.book_fee_tl} onChange={(e) => setForm({ ...form, book_fee_tl: e.target.value })} />
              </div>
              <div>
                <label className="label">Sınıf Kontenjanı</label>
                <input type="number" className="input" value={form.quota} onChange={(e) => setForm({ ...form, quota: e.target.value })} />
              </div>
              <div>
                <label className="label">Ders Saatleri / Programı</label>
                <input className="input" value={form.schedule_info} onChange={(e) => setForm({ ...form, schedule_info: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Açıklama</label>
                <textarea className="input" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary text-xs">İptal</button>
              <button type="submit" className="btn-primary text-xs">Kaydet</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminClassesPage() {
  const [classes, setClasses] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    name: '',
    program_id: '',
    level: '',
    instructor_label: '',
    quota: '8',
    schedule_text: 'Cumartesi - Pazar 10:00-12:30',
    room_name: 'Derslik 1',
    start_date: '2026-09-14',
    end_date: '2027-06-15',
    status: 'ACTIVE'
  });

  const [rosterClass, setRosterClass] = useState<any>(null);
  const [rosterStudents, setRosterStudents] = useState<any[]>([]);
  const [assignStudentId, setAssignStudentId] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [cRes, pRes, sRes] = await Promise.all([
        apiFetch('/academics/classes'),
        apiFetch('/academics/programs'),
        apiFetch('/students')
      ]);
      setClasses(cRes.classes || []);
      setPrograms(pRes.programs || []);
      setAllStudents(sRes.students || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      program_id: programs[0]?.id || '',
      level: 'B1',
      instructor_label: '',
      quota: '8',
      schedule_text: 'Cumartesi - Pazar 10:00-12:30',
      room_name: 'Derslik 1',
      start_date: new Date().toISOString().slice(0, 10),
      end_date: '2027-06-15',
      status: 'ACTIVE'
    });
    setModalOpen(true);
  };

  const openEdit = (cl: any) => {
    setEditing(cl);
    setForm({
      name: cl.name || '',
      program_id: cl.program_id || '',
      level: cl.level || '',
      instructor_label: cl.instructor_label || '',
      quota: String(cl.quota || 8),
      schedule_text: cl.schedule_text || '',
      room_name: cl.room_name || '',
      start_date: cl.start_date || '',
      end_date: cl.end_date || '',
      status: cl.status || 'ACTIVE'
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/academics/classes/${editing.id}`, { method: 'PUT', json: form });
      } else {
        await apiFetch('/academics/classes', { method: 'POST', json: form });
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openRoster = async (cl: any) => {
    setRosterClass(cl);
    const res = await apiFetch(`/academics/classes/${cl.id}/students`);
    setRosterStudents(res.students || []);
  };

  const handleAssignStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterClass || !assignStudentId) return;
    try {
      await apiFetch(`/academics/classes/${rosterClass.id}/students`, {
        method: 'POST',
        json: { student_id: assignStudentId }
      });
      setAssignStudentId('');
      await openRoster(rosterClass);
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    if (!rosterClass) return;
    try {
      await apiFetch(`/academics/classes/${rosterClass.id}/students/${studentId}`, { method: 'DELETE' });
      await openRoster(rosterClass);
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Sınıflar ve Gruplar</h1>
          <p className="text-sm text-slate-500">
            Sınıf kontenjanlarını, ders saatlerini, başlangıç/bitiş tarihlerini ve sınıf öğrenci listelerini yönetin.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary text-xs">
          <Plus className="h-4 w-4" /> Yeni Sınıf / Grup Oluştur
        </button>
      </div>

      {loading ? (
        <div className="card py-12 text-center text-sm text-slate-500">Sınıflar yükleniyor...</div>
      ) : classes.length === 0 ? (
        <div className="card py-12 text-center space-y-3">
          <School className="h-8 w-8 text-brand-500 mx-auto" />
          <div className="font-head text-base font-bold text-slate-900">Henüz sınıf oluşturulmadı</div>
          <p className="text-xs text-slate-500">İlk sınıfınızı oluşturup mevcut öğrencileri atayabilirsiniz.</p>
          <button type="button" onClick={openCreate} className="btn-primary text-xs mx-auto">
            <Plus className="h-4 w-4" /> İlk Sınıfı Oluştur
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {classes.map((cl) => (
            <div key={cl.id} className="card space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                    {cl.program_name}
                  </span>
                  <span className="text-xs font-semibold text-slate-600">
                    {cl.enrolled_count || 0} / {cl.quota} Öğrenci
                  </span>
                </div>
                <h3 className="mt-2 font-head text-base font-bold text-slate-900">{cl.name}</h3>
                <div className="mt-1 text-xs text-slate-500 space-y-0.5">
                  <div>Seviye: <strong>{cl.level || '-'}</strong> · Derslik: <strong>{cl.room_name || '-'}</strong></div>
                  {cl.schedule_text && <div>Program: {cl.schedule_text}</div>}
                  {cl.instructor_label && <div>Sınıf Eğitmen Notu: {cl.instructor_label}</div>}
                  <div>
                    Tarih: {formatDateTR(cl.start_date)} — {formatDateTR(cl.end_date)}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button type="button" onClick={() => openRoster(cl)} className="btn-primary py-1.5 px-3 text-xs">
                  <Users className="h-3.5 w-3.5" /> Öğrenci Listesi ({cl.enrolled_count || 0})
                </button>
                <button type="button" onClick={() => openEdit(cl)} className="btn-secondary py-1.5 px-3 text-xs">
                  <Edit3 className="h-3.5 w-3.5" /> Düzenle
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sınıf Oluştur/Düzenle Modalı */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSave} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-head text-lg font-bold text-slate-900">
                {editing ? 'Sınıfı Düzenle' : 'Yeni Sınıf / Grup Oluştur'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Sınıf Adı *</label>
                <input className="input" required placeholder="Örn: Cambridge Flyers Cmt-10" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="label">Eğitim Programı *</label>
                <select className="input" required value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })}>
                  <option value="">Seçiniz</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>{p.language} · {p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Seviye</label>
                <input className="input" placeholder="A2 / Flyers / DELF B1" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} />
              </div>
              <div>
                <label className="label">Kontenjan</label>
                <input type="number" className="input" value={form.quota} onChange={(e) => setForm({ ...form, quota: e.target.value })} />
              </div>
              <div>
                <label className="label">Derslik</label>
                <input className="input" value={form.room_name} onChange={(e) => setForm({ ...form, room_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Eğitmen Bilgisi (Metin Notu)</label>
                <input className="input" placeholder="Sadece bilgi etiketi (öğretmen girişi yoktur)" value={form.instructor_label} onChange={(e) => setForm({ ...form, instructor_label: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Ders Gün ve Saatleri</label>
                <input className="input" value={form.schedule_text} onChange={(e) => setForm({ ...form, schedule_text: e.target.value })} />
              </div>
              <div>
                <label className="label">Başlangıç Tarihi</label>
                <input type="date" className="input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div>
                <label className="label">Bitiş Tarihi</label>
                <input type="date" className="input" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary text-xs">İptal</button>
              <button type="submit" className="btn-primary text-xs">Kaydet</button>
            </div>
          </form>
        </div>
      )}

      {/* Sınıf Öğrenci Atama / Çıkarma Modalı */}
      {rosterClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-head text-lg font-bold text-slate-900">{rosterClass.name} · Öğrenci Listesi</h2>
                <p className="text-xs text-slate-500">Kontenjan: {rosterStudents.length} / {rosterClass.quota}</p>
              </div>
              <button type="button" onClick={() => setRosterClass(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAssignStudent} className="flex gap-2">
              <select className="input flex-1" required value={assignStudentId} onChange={(e) => setAssignStudentId(e.target.value)}>
                <option value="">Sınıfa atanacak öğrenciyi seçin...</option>
                {allStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.full_name} ({st.student_no}) {st.class_name ? `· Mevcut: ${st.class_name}` : ''}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-primary text-xs shrink-0">
                <UserPlus className="h-4 w-4" /> Ata
              </button>
            </form>

            {rosterStudents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Bu sınıfta henüz kayıtlı öğrenci bulunmuyor.</p>
            ) : (
              <div className="divide-y divide-slate-100 border rounded-xl border-slate-200">
                {rosterStudents.map((st) => (
                  <div key={st.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{st.first_name} {st.last_name}</span>{' '}
                      <span className="text-slate-500">({st.student_no})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveStudent(st.id)}
                      className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Sınıftan Çıkar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
