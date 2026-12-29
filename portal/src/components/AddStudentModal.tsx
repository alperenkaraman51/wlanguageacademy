import { AlertCircle, Check, Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { DISCOUNT_TYPES, PAYMENT_METHODS, REGISTRATION_TYPES, STUDENT_STATUSES } from '../../shared/constants';
import { apiFetch } from '../lib/api';

interface AddStudentModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (studentId: string, inviteUrl?: string | null) => void;
}

export function AddStudentModal({ open, onClose, onCreated }: AddStudentModalProps) {
  const [tab, setTab] = useState<1 | 2 | 3>(1);
  const [programs, setPrograms] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [existingParents, setExistingParents] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    registration_type: 'EXISTING',
    status: 'ACTIVE',
    tc_no: '',
    first_name: '',
    last_name: '',
    mother_name: '',
    father_name: '',
    birth_place: '',
    birth_date: '',
    gender: '',
    school_name: '',
    school_grade: '',
    student_phone: '',
    first_enrollment_date: new Date().toISOString().slice(0, 10),
    enrollment_end_date: '',
    current_period_id: '',
    language: 'İngilizce',
    current_level: '',
    current_program_id: '',
    current_class_id: '',
    notes: '',

    // Veli
    parent_mode: 'NEW_INFO_ONLY' as 'NONE' | 'EXISTING' | 'NEW_INFO_ONLY' | 'NEW_WITH_ACCOUNT',
    existing_parent_id: '',
    parent_relation: 'Anne',
    parent_full_name: '',
    parent_tc_no: '',
    parent_phone: '',
    parent_email: '',
    parent_occupation: '',
    parent_birth_place: '',
    parent_birth_date: '',
    parent_address: '',
    parent_initial_password: '',

    // Geçmiş & Finans
    opening_balance_tl: '',
    opening_balance_period: 'Önceki Dönemden Devreden',
    opening_balance_note: '',
    create_payment_plan: false,
    plan_title: '2026-2027 Eğitim Ödeme Planı',
    plan_is_historical: false,
    tuition_fee_tl: '',
    book_fee_tl: '',
    scholarship_rate: '0',
    discount_type: '',
    discount_tl: '',
    down_payment_tl: '',
    installment_count: '8',
    first_due_date: new Date().toISOString().slice(0, 10),
    historical_paid_tl: '',
    historical_paid_date: new Date().toISOString().slice(0, 10),
    historical_paid_method: 'CASH',
    historical_paid_note: ''
  });

  const [historyItems, setHistoryItems] = useState<
    Array<{ category: string; period_label: string; program_name: string; level: string; title: string; details: string }>
  >([]);

  useEffect(() => {
    if (!open) return;
    Promise.all([
      apiFetch('/academics/programs'),
      apiFetch('/academics/classes'),
      apiFetch('/academics/periods'),
      apiFetch('/parents')
    ])
      .then(([pRes, cRes, perRes, parRes]) => {
        setPrograms(pRes.programs || []);
        setClasses(cRes.classes || []);
        setPeriods(perRes.periods || []);
        setExistingParents(parRes.parents || []);
        const curPer = (perRes.periods || []).find((x: any) => x.is_current);
        if (curPer) setForm((f) => ({ ...f, current_period_id: curPer.id }));
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const setField = (k: keyof typeof form, v: any) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError('Öğrenci adı ve soyadı zorunludur.');
      setTab(1);
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ id: string; invite_url?: string | null }>('/students', {
        method: 'POST',
        json: {
          ...form,
          historical_records: historyItems
        }
      });
      onCreated(res.id, res.invite_url);
    } catch (err: any) {
      setError(err?.message || 'Öğrenci kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 my-auto max-h-[92vh] flex flex-col">
        {/* Başlık */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-head text-lg font-bold text-slate-900">Öğrenci Ekle (Mevcut veya Yeni Öğrenci)</h2>
            <p className="text-xs text-slate-500">
              Veli hesabı olmadan doğrudan aktif öğrenci kaydedebilir, eksik bilgileri daha sonra tamamlayabilirsiniz.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Aşama Sekmeleri */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
          {[
            { n: 1 as const, t: '1. Öğrenci & Eğitim Bilgileri' },
            { n: 2 as const, t: '2. Veli & Hesap İlişkisi' },
            { n: 3 as const, t: '3. Geçmiş, Borç & Ödeme Planı' }
          ].map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => setTab(s.n)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                tab === s.n ? 'bg-brand-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.t}
            </button>
          ))}
        </div>

        {/* Gövde */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {tab === 1 && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label">Kayıt Türü *</label>
                <select className="input" value={form.registration_type} onChange={(e) => setField('registration_type', e.target.value)}>
                  {Object.entries(REGISTRATION_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Öğrenci Durumu *</label>
                <select className="input" value={form.status} onChange={(e) => setField('status', e.target.value)}>
                  {Object.entries(STUDENT_STATUSES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Kayıt Başlangıç Tarihi</label>
                <input type="date" className="input" value={form.first_enrollment_date} onChange={(e) => setField('first_enrollment_date', e.target.value)} />
              </div>
              <div>
                <label className="label">Kayıt Bitiş Tarihi</label>
                <input type="date" className="input" value={form.enrollment_end_date} onChange={(e) => setField('enrollment_end_date', e.target.value)} />
              </div>

              <div>
                <label className="label">Öğrenci Adı *</label>
                <input className="input" required value={form.first_name} onChange={(e) => setField('first_name', e.target.value)} placeholder="Adı" />
              </div>
              <div>
                <label className="label">Öğrenci Soyadı *</label>
                <input className="input" required value={form.last_name} onChange={(e) => setField('last_name', e.target.value)} placeholder="Soyadı" />
              </div>
              <div>
                <label className="label">T.C. Kimlik Numarası</label>
                <input className="input" maxLength={11} value={form.tc_no} onChange={(e) => setField('tc_no', e.target.value)} placeholder="11 haneli (opsiyonel)" />
              </div>

              <div>
                <label className="label">Doğum Tarihi</label>
                <input type="date" className="input" value={form.birth_date} onChange={(e) => setField('birth_date', e.target.value)} />
              </div>
              <div>
                <label className="label">Doğum Yeri</label>
                <input className="input" value={form.birth_place} onChange={(e) => setField('birth_place', e.target.value)} placeholder="Örn: Bursa" />
              </div>
              <div>
                <label className="label">Cinsiyet</label>
                <select className="input" value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                  <option value="">Belirtilmedi</option>
                  <option value="Kız">Kız / Kadın</option>
                  <option value="Erkek">Erkek</option>
                </select>
              </div>

              <div>
                <label className="label">Anne Adı</label>
                <input className="input" value={form.mother_name} onChange={(e) => setField('mother_name', e.target.value)} />
              </div>
              <div>
                <label className="label">Baba Adı</label>
                <input className="input" value={form.father_name} onChange={(e) => setField('father_name', e.target.value)} />
              </div>
              <div>
                <label className="label">Öğrenci Telefonu (Opsiyonel)</label>
                <input className="input" value={form.student_phone} onChange={(e) => setField('student_phone', e.target.value)} placeholder="05XX..." />
              </div>

              <div>
                <label className="label">Öğrenim Gördüğü Okul</label>
                <input className="input" value={form.school_name} onChange={(e) => setField('school_name', e.target.value)} placeholder="Okul adı" />
              </div>
              <div>
                <label className="label">Okul Sınıfı</label>
                <input className="input" value={form.school_grade} onChange={(e) => setField('school_grade', e.target.value)} placeholder="Örn: 6. Sınıf" />
              </div>
              <div>
                <label className="label">Mevcut Eğitim Dönemi</label>
                <select className="input" value={form.current_period_id} onChange={(e) => setField('current_period_id', e.target.value)}>
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Eğitim Dili</label>
                <select className="input" value={form.language} onChange={(e) => setField('language', e.target.value)}>
                  <option value="İngilizce">İngilizce</option>
                  <option value="Fransızca">Fransızca</option>
                </select>
              </div>
              <div>
                <label className="label">Eğitim Programı</label>
                <select
                  className="input"
                  value={form.current_program_id}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const pr = programs.find((x) => x.id === pid);
                    setForm((f) => ({
                      ...f,
                      current_program_id: pid,
                      language: pr?.language || f.language,
                      tuition_fee_tl: f.tuition_fee_tl || (pr?.default_fee_kurus ? String(pr.default_fee_kurus / 100) : ''),
                      book_fee_tl: f.book_fee_tl || (pr?.book_fee_kurus ? String(pr.book_fee_kurus / 100) : '')
                    }));
                  }}
                >
                  <option value="">Seçiniz (Sonradan atanabilir)</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>[{p.language}] {p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Eğitim Seviyesi</label>
                <input className="input" value={form.current_level} onChange={(e) => setField('current_level', e.target.value)} placeholder="Örn: Movers / B1 / DELF A2" />
              </div>

              <div>
                <label className="label">Mevcut Sınıf / Grup</label>
                <select className="input" value={form.current_class_id} onChange={(e) => setField('current_class_id', e.target.value)}>
                  <option value="">Sınıf Seçilmedi</option>
                  {classes.map((cl) => (
                    <option key={cl.id} value={cl.id}>{cl.name} ({cl.enrolled_count}/{cl.quota})</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label">Açıklamalar / Notlar</label>
                <input className="input" value={form.notes} onChange={(e) => setField('notes', e.target.value)} placeholder="Özel notlar, sağlık/alerji veya akademik bilgi…" />
              </div>
            </div>
          )}

          {tab === 2 && (
            <div className="space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {[
                  { key: 'NEW_INFO_ONLY', title: 'Hesap Açmadan Veli Bilgisi Kaydet', desc: 'Veli iletişim bilgisi kaydedilir; portal hesabı sonradan açılabilir.' },
                  { key: 'NEW_WITH_ACCOUNT', title: 'Yeni Veli Bilgisi + Portal Hesabı Aç', desc: 'Veli kaydı ve veli giriş hesabı birlikte oluşturulur.' },
                  { key: 'EXISTING', title: 'Mevcut Veli Kaydını Seç (Kardeş Bağla)', desc: 'Sistemde kayıtlı bir veliye ikinci/üçüncü öğrenciyi bağlar.' },
                  { key: 'NONE', title: 'Veli Olmadan Öğrenciyi Kaydet', desc: 'Yetişkin öğrenci veya veli bilgisi daha sonra girilecek kayıtlar.' }
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setField('parent_mode', opt.key)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      form.parent_mode === opt.key ? 'border-brand-600 bg-brand-50/80 ring-1 ring-brand-600' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-head text-sm font-bold text-slate-900">{opt.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{opt.desc}</div>
                  </button>
                ))}
              </div>

              {form.parent_mode === 'EXISTING' && (
                <div className="grid gap-4 sm:grid-cols-2 pt-2">
                  <div>
                    <label className="label">Mevcut Veli Seçiniz *</label>
                    <select className="input" value={form.existing_parent_id} onChange={(e) => setField('existing_parent_id', e.target.value)}>
                      <option value="">Veli Seçin…</option>
                      {existingParents.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} {p.phone ? `(${p.phone})` : ''} {p.has_account ? '· [Hesaplı]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Yakınlık Derecesi</label>
                    <input className="input" value={form.parent_relation} onChange={(e) => setField('parent_relation', e.target.value)} placeholder="Anne / Baba / Vasi" />
                  </div>
                </div>
              )}

              {(form.parent_mode === 'NEW_INFO_ONLY' || form.parent_mode === 'NEW_WITH_ACCOUNT') && (
                <div className="grid gap-4 sm:grid-cols-3 pt-2">
                  <div>
                    <label className="label">Veli Adı Soyadı *</label>
                    <input className="input" value={form.parent_full_name} onChange={(e) => setField('parent_full_name', e.target.value)} placeholder="Ad Soyad" />
                  </div>
                  <div>
                    <label className="label">Yakınlık Derecesi</label>
                    <select className="input" value={form.parent_relation} onChange={(e) => setField('parent_relation', e.target.value)}>
                      <option value="Anne">Anne</option>
                      <option value="Baba">Baba</option>
                      <option value="Vasi">Yasal Temsilci / Vasi</option>
                      <option value="Kendisi">Kendisi (Reşit Öğrenci)</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Veli Telefonu</label>
                    <input className="input" value={form.parent_phone} onChange={(e) => setField('parent_phone', e.target.value)} placeholder="05XX XXX XX XX" />
                  </div>
                  <div>
                    <label className="label">Veli E-posta {form.parent_mode === 'NEW_WITH_ACCOUNT' ? '*' : ''}</label>
                    <input type="email" className="input" value={form.parent_email} onChange={(e) => setField('parent_email', e.target.value)} placeholder="ornek@eposta.com" />
                  </div>
                  <div>
                    <label className="label">Veli T.C. Kimlik No</label>
                    <input className="input" maxLength={11} value={form.parent_tc_no} onChange={(e) => setField('parent_tc_no', e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Meslek</label>
                    <input className="input" value={form.parent_occupation} onChange={(e) => setField('parent_occupation', e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Doğum Yeri</label>
                    <input className="input" value={form.parent_birth_place} onChange={(e) => setField('parent_birth_place', e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Doğum Tarihi</label>
                    <input type="date" className="input" value={form.parent_birth_date} onChange={(e) => setField('parent_birth_date', e.target.value)} />
                  </div>
                  {form.parent_mode === 'NEW_WITH_ACCOUNT' && (
                    <div>
                      <label className="label">Başlangıç Parolası (Opsiyonel)</label>
                      <input className="input" value={form.parent_initial_password} onChange={(e) => setField('parent_initial_password', e.target.value)} placeholder="Boşsa davet linki üretilir" />
                    </div>
                  )}
                  <div className="sm:col-span-3">
                    <label className="label">Adres</label>
                    <input className="input" value={form.parent_address} onChange={(e) => setField('parent_address', e.target.value)} />
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 3 && (
            <div className="space-y-6">
              {/* Geçmiş Eğitim Kayıtları */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-head text-sm font-bold text-slate-900">Mevcut Öğrencinin Geçmiş Eğitim Kayıtları</h3>
                    <p className="text-xs text-slate-500">Daha önce katıldığı kurlar, sınıflar, burslar veya devam özetleri (güncel dönemden ayrı saklanır).</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryItems((prev) => [
                        ...prev,
                        { category: 'EDUCATION', period_label: '2024-2025', program_name: '', level: '', title: '', details: '' }
                      ])
                    }
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    <Plus className="h-3.5 w-3.5" /> Geçmiş Kayıt Ekle
                  </button>
                </div>

                {historyItems.length > 0 && (
                  <div className="mt-3 space-y-2.5">
                    {historyItems.map((hi, idx) => (
                      <div key={idx} className="grid gap-2 sm:grid-cols-12 rounded-xl bg-slate-50 p-2.5 items-center">
                        <input
                          className="input sm:col-span-2 text-xs"
                          placeholder="Dönem (2024-25)"
                          value={hi.period_label}
                          onChange={(e) =>
                            setHistoryItems((arr) => arr.map((x, i) => (i === idx ? { ...x, period_label: e.target.value } : x)))
                          }
                        />
                        <input
                          className="input sm:col-span-3 text-xs"
                          placeholder="Önceki Program / Seviye"
                          value={hi.program_name}
                          onChange={(e) =>
                            setHistoryItems((arr) => arr.map((x, i) => (i === idx ? { ...x, program_name: e.target.value } : x)))
                          }
                        />
                        <input
                          className="input sm:col-span-3 text-xs"
                          placeholder="Başlık (Örn: Flyers Tamamladı)"
                          value={hi.title}
                          onChange={(e) =>
                            setHistoryItems((arr) => arr.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                          }
                        />
                        <input
                          className="input sm:col-span-3 text-xs"
                          placeholder="Detay / Not"
                          value={hi.details}
                          onChange={(e) =>
                            setHistoryItems((arr) => arr.map((x, i) => (i === idx ? { ...x, details: e.target.value } : x)))
                          }
                        />
                        <button
                          type="button"
                          onClick={() => setHistoryItems((arr) => arr.filter((_, i) => i !== idx))}
                          className="sm:col-span-1 text-rose-500 hover:text-rose-700 justify-self-center"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Devreden Açılış Borcu */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                <h3 className="font-head text-sm font-bold text-slate-900">Devreden / Açılış Borç Bakiyesi (Opsiyonel)</h3>
                <p className="text-xs text-slate-600 mb-3">
                  Geçmiş dönemden kalan mevcut bir borç varsa girin. Bu tutar tahsilat olarak gösterilmez, devreden borç olarak eklenir.
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">Devreden Borç Tutarı (TRY)</label>
                    <input className="input" value={form.opening_balance_tl} onChange={(e) => setField('opening_balance_tl', e.target.value)} placeholder="Örn: 7500" />
                  </div>
                  <div>
                    <label className="label">İlgili Geçmiş Dönem</label>
                    <input className="input" value={form.opening_balance_period} onChange={(e) => setField('opening_balance_period', e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Açıklama</label>
                    <input className="input" value={form.opening_balance_note} onChange={(e) => setField('opening_balance_note', e.target.value)} placeholder="Geçmiş dönem bakiye devri" />
                  </div>
                </div>
              </div>

              {/* İlk Ödeme Planı & Geçmiş Tahsilat */}
              <div className="rounded-xl border border-slate-200 p-4">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand-600"
                    checked={form.create_payment_plan}
                    onChange={(e) => setField('create_payment_plan', e.target.checked)}
                  />
                  <span className="font-head text-sm font-bold text-slate-900">
                    Şimdi Ödeme Planı ve Varsa Geçmiş Tahsilat Bilgisi Tanımla
                  </span>
                </label>

                {form.create_payment_plan && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className="label">Eğitim Ücreti (TRY)</label>
                      <input className="input" value={form.tuition_fee_tl} onChange={(e) => setField('tuition_fee_tl', e.target.value)} placeholder="48000" />
                    </div>
                    <div>
                      <label className="label">Kitap Ücreti (TRY)</label>
                      <input className="input" value={form.book_fee_tl} onChange={(e) => setField('book_fee_tl', e.target.value)} placeholder="4500" />
                    </div>
                    <div>
                      <label className="label">Burs Yüzdesi (%)</label>
                      <input className="input" type="number" min={0} max={100} value={form.scholarship_rate} onChange={(e) => setField('scholarship_rate', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">İndirim Türü</label>
                      <select className="input" value={form.discount_type} onChange={(e) => setField('discount_type', e.target.value)}>
                        <option value="">İndirim Yok</option>
                        {Object.entries(DISCOUNT_TYPES).map(([k, v]) => (
                          <option key={k} value={k}>{v} İndirimi</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">İndirim Tutarı (TRY)</label>
                      <input className="input" value={form.discount_tl} onChange={(e) => setField('discount_tl', e.target.value)} placeholder="0" />
                    </div>
                    <div>
                      <label className="label">Peşinat (TRY)</label>
                      <input className="input" value={form.down_payment_tl} onChange={(e) => setField('down_payment_tl', e.target.value)} placeholder="0" />
                    </div>
                    <div>
                      <label className="label">Taksit Sayısı</label>
                      <input className="input" type="number" min={1} max={24} value={form.installment_count} onChange={(e) => setField('installment_count', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">İlk Vade Tarihi</label>
                      <input type="date" className="input" value={form.first_due_date} onChange={(e) => setField('first_due_date', e.target.value)} />
                    </div>

                    <div className="sm:col-span-4 border-t border-slate-100 pt-3 mt-1">
                      <span className="text-xs font-bold text-brand-700">Önceden Ödenmiş Geçmiş Tahsilat Girişi (Opsiyonel)</span>
                    </div>
                    <div>
                      <label className="label">Geçmişte Ödenen (TRY)</label>
                      <input className="input" value={form.historical_paid_tl} onChange={(e) => setField('historical_paid_tl', e.target.value)} placeholder="Örn: 15000" />
                    </div>
                    <div>
                      <label className="label">Ödeme Tarihi</label>
                      <input type="date" className="input" value={form.historical_paid_date} onChange={(e) => setField('historical_paid_date', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Ödeme Yöntemi</label>
                      <select className="input" value={form.historical_paid_method} onChange={(e) => setField('historical_paid_method', e.target.value)}>
                        {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">Tahsilat Açıklaması</label>
                      <input className="input" value={form.historical_paid_note} onChange={(e) => setField('historical_paid_note', e.target.value)} placeholder="Geçmiş dönem tahsilatı" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Alt Butonlar — Her sekmeden hemen kaydedilebilir! */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex gap-2">
              {tab > 1 && (
                <button type="button" onClick={() => setTab((t) => (t - 1) as 1 | 2 | 3)} className="btn-secondary">
                  ← Önceki Aşama
                </button>
              )}
              {tab < 3 && (
                <button type="button" onClick={() => setTab((t) => (t + 1) as 1 | 2 | 3)} className="btn-secondary">
                  Sonraki Aşama →
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">İptal</button>
              <button type="submit" disabled={busy} className="btn-primary">
                <Check className="h-4 w-4" />
                {busy ? 'Kaydediliyor…' : 'Öğrenciyi Kaydet'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
