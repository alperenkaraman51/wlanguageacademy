import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Send } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface PublicProgram {
  id: string;
  code: string;
  name: string;
  language: 'İngilizce' | 'Fransızca';
  level: string;
  age_range: string | null;
  duration_text: string | null;
  schedule_info: string | null;
  description: string | null;
}

export function RegisterPage() {
  const [step, setStep] = useState(1);
  const [programs, setPrograms] = useState<PublicProgram[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedNo, setSubmittedNo] = useState('');

  const [form, setForm] = useState({
    student_first_name: '',
    student_last_name: '',
    student_tc_no: '',
    student_birth_date: '',
    student_school: '',
    student_grade: '',
    parent_full_name: '',
    parent_tc_no: '',
    parent_phone: '',
    parent_email: '',
    parent_relation: 'Anne',
    parent_address: '',
    selected_language: 'İngilizce' as 'İngilizce' | 'Fransızca',
    selected_program_id: '',
    preferred_schedule: 'Hafta Sonu',
    level_note: '',
    notes: '',
    kvkk_approved: false
  });

  useEffect(() => {
    apiFetch<{ programs: PublicProgram[] }>('/public/programs')
      .then((r) => {
        setPrograms(r.programs || []);
        const firstEn = (r.programs || []).find((p) => p.language === 'İngilizce');
        if (firstEn) setForm((f) => ({ ...f, selected_program_id: firstEn.id }));
      })
      .catch(() => {});
  }, []);

  const setField = (k: keyof typeof form, v: any) => setForm((prev) => ({ ...prev, [k]: v }));

  const nextStep = () => {
    setError('');
    if (step === 1) {
      if (!form.student_first_name.trim() || !form.student_last_name.trim()) {
        setError('Öğrenci adı ve soyadı zorunludur.');
        return;
      }
    }
    if (step === 2) {
      if (!form.parent_full_name.trim() || form.parent_phone.trim().length < 10) {
        setError('Veli adı soyadı ve geçerli bir telefon numarası zorunludur.');
        return;
      }
    }
    if (step === 3 && !form.selected_program_id) {
      setError('Lütfen bir eğitim programı seçiniz.');
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.kvkk_approved) {
      setError('Başvuruyu tamamlamak için KVKK aydınlatma metnini onaylamanız gerekmektedir.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ application_no: string }>('/public/apply', {
        method: 'POST',
        json: form
      });
      setSubmittedNo(res.application_no);
    } catch (err: any) {
      setError(err?.message || 'Başvuru gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const filteredPrograms = programs.filter((p) => p.language === form.selected_language);
  const chosenProg = programs.find((p) => p.id === form.selected_program_id);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="/" className="flex items-center gap-3">
            <img src="/portal/logo-pro.png" alt="W Language Academy" className="h-11 w-auto" />
            <span className="font-head text-base font-bold text-slate-900">Yeni Öğrenci Online Kayıt Başvurusu</span>
          </a>
          <Link to="/login" className="text-sm font-semibold text-brand-600 hover:underline">
            Portal Girişi →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {submittedNo ? (
          <div className="card p-8 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
            <span className="mt-3 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              BAŞVURU DURUMU: BEKLEMEDE
            </span>
            <h1 className="mt-3 font-head text-2xl font-bold text-slate-900">Başvurunuz Alındı!</h1>
            <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
              Ön kayıt başvurunuz W Language Academy eğitim danışmanlarımıza iletilmiştir. Seviye tespit ve kesin kayıt işlemleri için en kısa sürede sizinle iletişime geçeceğiz.
            </p>
            <div className="mt-5 inline-block rounded-2xl border border-brand-200 bg-brand-50 px-6 py-4">
              <span className="block text-xs uppercase tracking-wider text-brand-700 font-semibold">Başvuru Takip Numaranız</span>
              <strong className="mt-1 block font-head text-2xl text-brand-800">{submittedNo}</strong>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <a href="/" className="btn-secondary">Ana Sayfaya Dön</a>
              <Link to="/login" className="btn-primary">Veli / Yönetim Girişi</Link>
            </div>
          </div>
        ) : (
          <div className="card p-6 sm:p-8">
            {/* 4 Aşamalı İlerleme Çubuğu */}
            <div className="mb-7 grid grid-cols-4 gap-2">
              {[
                { n: 1, t: '1. Öğrenci Bilgileri' },
                { n: 2, t: '2. Veli Bilgileri' },
                { n: 3, t: '3. Program Seçimi' },
                { n: 4, t: '4. Başvuru & Onay' }
              ].map((s) => (
                <div
                  key={s.n}
                  className={`rounded-xl px-2.5 py-2 text-center text-xs font-semibold transition ${
                    step === s.n
                      ? 'bg-brand-600 text-white shadow-sm'
                      : step > s.n
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {s.t}
                </div>
              ))}
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {step === 1 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Öğrenci Adı *</label>
                    <input className="input" required value={form.student_first_name} onChange={(e) => setField('student_first_name', e.target.value)} placeholder="Örn: Elif" />
                  </div>
                  <div>
                    <label className="label">Öğrenci Soyadı *</label>
                    <input className="input" required value={form.student_last_name} onChange={(e) => setField('student_last_name', e.target.value)} placeholder="Örn: Yılmaz" />
                  </div>
                  <div>
                    <label className="label">Öğrenci T.C. Kimlik No (Opsiyonel)</label>
                    <input className="input" maxLength={11} value={form.student_tc_no} onChange={(e) => setField('student_tc_no', e.target.value)} placeholder="11 haneli T.C. No" />
                  </div>
                  <div>
                    <label className="label">Doğum Tarihi</label>
                    <input type="date" className="input" value={form.student_birth_date} onChange={(e) => setField('student_birth_date', e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Öğrenim Gördüğü Okul</label>
                    <input className="input" value={form.student_school} onChange={(e) => setField('student_school', e.target.value)} placeholder="Okul adı" />
                  </div>
                  <div>
                    <label className="label">Sınıfı</label>
                    <input className="input" value={form.student_grade} onChange={(e) => setField('student_grade', e.target.value)} placeholder="Örn: 5. Sınıf / Lise 10 / Üniversite" />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Veli Adı Soyadı *</label>
                    <input className="input" required value={form.parent_full_name} onChange={(e) => setField('parent_full_name', e.target.value)} placeholder="Örn: Ayşe Yılmaz" />
                  </div>
                  <div>
                    <label className="label">Yakınlık Derecesi</label>
                    <select className="input" value={form.parent_relation} onChange={(e) => setField('parent_relation', e.target.value)}>
                      <option value="Anne">Anne</option>
                      <option value="Baba">Baba</option>
                      <option value="Kendisi (Yetişkin)">Kendisi (18+ Yetişkin Öğrenci)</option>
                      <option value="Vasi">Yasal Temsilci / Vasi</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Telefon Numarası *</label>
                    <input className="input" required value={form.parent_phone} onChange={(e) => setField('parent_phone', e.target.value)} placeholder="05XX XXX XX XX" />
                  </div>
                  <div>
                    <label className="label">E-posta Adresi</label>
                    <input type="email" className="input" value={form.parent_email} onChange={(e) => setField('parent_email', e.target.value)} placeholder="ornek@eposta.com" />
                  </div>
                  <div>
                    <label className="label">Veli T.C. Kimlik No (Opsiyonel)</label>
                    <input className="input" maxLength={11} value={form.parent_tc_no} onChange={(e) => setField('parent_tc_no', e.target.value)} placeholder="11 haneli T.C. No" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Adres</label>
                    <input className="input" value={form.parent_address} onChange={(e) => setField('parent_address', e.target.value)} placeholder="Mahalle, sokak, ilçe / Bursa" />
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div>
                    <label className="label">Eğitim Dili Seçiniz</label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['İngilizce', 'Fransızca'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
                            const first = programs.find((p) => p.language === lang);
                            setForm((f) => ({ ...f, selected_language: lang, selected_program_id: first?.id || '' }));
                          }}
                          className={`rounded-xl border p-3 text-sm font-bold transition ${
                            form.selected_language === lang
                              ? 'border-brand-600 bg-brand-50 text-brand-700'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {lang} Programları
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="label">Eğitim Programı *</label>
                    <div className="grid gap-2.5">
                      {filteredPrograms.map((p) => (
                        <label
                          key={p.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                            form.selected_program_id === p.id
                              ? 'border-brand-600 bg-brand-50/70'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="prog"
                            className="mt-1 accent-brand-600"
                            checked={form.selected_program_id === p.id}
                            onChange={() => setField('selected_program_id', p.id)}
                          />
                          <div>
                            <div className="font-head text-sm font-bold text-slate-900">{p.name}</div>
                            <div className="text-xs text-slate-500">
                              Seviye: {p.level} {p.age_range ? `· ${p.age_range}` : ''} {p.duration_text ? `· ${p.duration_text}` : ''}
                            </div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Tercih Edilen Gün / Zaman</label>
                      <select className="input" value={form.preferred_schedule} onChange={(e) => setField('preferred_schedule', e.target.value)}>
                        <option value="Hafta Sonu">Hafta Sonu Grupları</option>
                        <option value="Hafta İçi Akşam / Okul Sonrası">Hafta İçi Okul / İş Sonrası</option>
                        <option value="Hafta İçi Gündüz">Hafta İçi Gündüz</option>
                        <option value="Esnek / Danışmanla Planlansın">Esnek / Danışmanla Planlansın</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">Tahmini Dil Seviyesi</label>
                      <input className="input" value={form.level_note} onChange={(e) => setField('level_note', e.target.value)} placeholder="Örn: Başlangıç / A2 / Seviye Tespiti İstiyorum" />
                    </div>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-2">
                    <div className="flex justify-between"><span className="text-slate-500">Öğrenci:</span><strong>{form.student_first_name} {form.student_last_name}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-500">Veli / İletişim:</span><strong>{form.parent_full_name} ({form.parent_phone})</strong></div>
                    <div className="flex justify-between"><span className="text-slate-500">Seçilen Program:</span><strong>{chosenProg?.name || form.selected_language}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-500">Zaman Tercihi:</span><strong>{form.preferred_schedule}</strong></div>
                  </div>

                  <div>
                    <label className="label">Ek Notunuz (Opsiyonel)</label>
                    <textarea rows={3} className="input" value={form.notes} onChange={(e) => setField('notes', e.target.value)} placeholder="Hedeflediğiniz sınav tarihi veya belirtmek istediğiniz özel notlar…" />
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-brand-600"
                      checked={form.kvkk_approved}
                      onChange={(e) => setField('kvkk_approved', e.target.checked)}
                    />
                    <span>
                      6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında öğrenci ve veli iletişim bilgilerimin seviye tespit, kayıt ve eğitim danışmanlığı süreçleri amacıyla W Language Academy tarafından işlenmesini onaylıyorum.
                    </span>
                  </label>
                </div>
              )}

              <div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-5">
                {step > 1 ? (
                  <button type="button" onClick={() => setStep((s) => s - 1)} className="btn-secondary">
                    <ArrowLeft className="h-4 w-4" /> Geri
                  </button>
                ) : (
                  <span />
                )}

                {step < 4 ? (
                  <button type="button" onClick={nextStep} className="btn-primary">
                    Devam Et <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button type="submit" disabled={busy} className="btn-accent">
                    <Send className="h-4 w-4" /> {busy ? 'Gönderiliyor…' : 'Başvuruyu Tamamla'}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
