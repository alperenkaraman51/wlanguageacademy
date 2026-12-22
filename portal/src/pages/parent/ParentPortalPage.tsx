import {
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Download,
  FileCheck2,
  GraduationCap,
  LogOut,
  TrendingUp,
  Users
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ATTENDANCE_STATUSES,
  formatDateTR,
  formatTRY,
  PAYMENT_METHODS,
  SIGNATURE_MODES,
  STUDENT_STATUSES
} from '../../../shared/constants';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

type ParentTab = 'overview' | 'finance' | 'attendance' | 'progress' | 'documents' | 'announcements';

export function ParentPortalPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [tab, setTab] = useState<ParentTab>('overview');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const load = async (sid = selectedStudentId) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/parent-portal/overview${sid ? `?student_id=${encodeURIComponent(sid)}` : ''}`);
      setData(res);
      if (res.selected_student?.id) {
        setSelectedStudentId(res.selected_student.id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('');
  }, []);

  const handleSwitchChild = (sid: string) => {
    setSelectedStudentId(sid);
    load(sid);
  };

  const handleDigitalConfirm = async (contractId: string) => {
    if (
      !window.confirm(
        'Sözleşme metnini ve ödeme planını incelediğinizi belirten Veli Portalı Dijital Ön Onayı vermek istiyor musunuz? (Not: Hukuken geçerli ıslak imzalı fiziksel nüsha kurumda ayrıca imzalanır.)'
      )
    ) {
      return;
    }
    try {
      await apiFetch(`/parent-portal/contracts/${contractId}/digital-confirm`, { method: 'POST', json: {} });
      setToast('Dijital ön onayınız kaydedildi.');
      setTimeout(() => setToast(''), 4000);
      await load(selectedStudentId);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const child = data?.selected_student;
  const fin = data?.finance;
  const progressList: any[] = data?.progress_reports || [];
  const latestProgress = progressList.length > 0 ? progressList[progressList.length - 1] : null;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Üst Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/portal/logo-pro.png" alt="W Language Academy" className="h-10 w-auto" />
            <div>
              <div className="font-head text-sm sm:text-base font-bold text-slate-900">W Language Academy</div>
              <div className="text-[11px] font-semibold text-brand-600">Veli Bilgilendirme Portalı</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs font-semibold text-slate-700">{user?.full_name}</span>
            <button type="button" onClick={handleLogout} className="btn-secondary py-1.5 px-3 text-xs">
              <LogOut className="h-3.5 w-3.5" /> Çıkış
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6 space-y-5">
        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> {toast}
          </div>
        )}

        {loading ? (
          <div className="card py-16 text-center text-sm text-slate-500">Öğrenci bilgileriniz yükleniyor...</div>
        ) : !data?.children?.length ? (
          <div className="card py-14 text-center space-y-2">
            <Users className="h-8 w-8 text-brand-600 mx-auto" />
            <h2 className="font-head text-lg font-bold text-slate-900">Henüz Bağlı Öğrenci Bulunmuyor</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Veli hesabınıza henüz öğrenci tanımlanmamış. Lütfen W Language Academy öğrenci işleriyle (0544 473 76 93) iletişime geçiniz.
            </p>
          </div>
        ) : (
          <>
            {/* Çoklu Çocuk Geçiş Çubuğu */}
            {data.children.length > 1 && (
              <div className="card p-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-500 px-2 flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-brand-600" /> Çocuklarım:
                </span>
                {data.children.map((ch: any) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSwitchChild(ch.id)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      ch.id === child?.id
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {ch.first_name} {ch.last_name} ({ch.program_name || ch.language})
                  </button>
                ))}
              </div>
            )}

            {/* Seçili Çocuk Özet Başlığı */}
            {child && (
              <div className="card bg-gradient-to-r from-brand-700 to-brand-600 text-white p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 font-head text-xl font-bold">
                      {child.first_name?.[0]}
                      {child.last_name?.[0]}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-head text-xl font-bold">
                          {child.first_name} {child.last_name}
                        </h1>
                        <span className="rounded-lg bg-white/20 px-2.5 py-0.5 text-xs font-semibold">{child.student_no}</span>
                        <span className="rounded-lg bg-accent-500 px-2.5 py-0.5 text-xs font-bold">
                          {STUDENT_STATUSES[child.status as keyof typeof STUDENT_STATUSES] || child.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-brand-100">
                        Program: <strong>{child.program_name || child.language}</strong> · Sınıf:{' '}
                        <strong>{child.class_name || 'Planlanıyor'}</strong> · Seviye:{' '}
                        <strong>{child.current_level || '-'}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white/10 px-3 py-2">
                      <div className="text-[11px] text-brand-100">Devam Oranı</div>
                      <div className="font-head text-base font-bold">
                        {data.attendance.rate_percent !== null ? `%${data.attendance.rate_percent}` : '-'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/10 px-3 py-2">
                      <div className="text-[11px] text-brand-100">Ödenen</div>
                      <div className="font-head text-base font-bold">{formatTRY(fin.summary.paid_total_kurus)}</div>
                    </div>
                    <div className="rounded-xl bg-white/10 px-3 py-2">
                      <div className="text-[11px] text-brand-100">Kalan Borç</div>
                      <div className="font-head text-base font-bold">{formatTRY(fin.summary.remaining_debt_kurus)}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Sekmeler */}
            <div className="flex overflow-x-auto gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
              {[
                { id: 'overview', label: 'Genel Bakış', icon: GraduationCap },
                { id: 'finance', label: 'Ödeme Planı & Borç', icon: CreditCard },
                { id: 'attendance', label: 'Devam Durumu', icon: CalendarCheck },
                { id: 'progress', label: 'Eğitim Gelişimi', icon: TrendingUp },
                { id: 'documents', label: 'Sözleşme & Belgeler', icon: FileCheck2 },
                { id: 'announcements', label: 'Duyurular', icon: Bell }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as ParentTab)}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      tab === item.id ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {item.label}
                  </button>
                );
              })}
            </div>

            {tab === 'overview' && child && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="card space-y-2.5">
                  <h2 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-brand-600" /> Eğitim & Sınıf Bilgileri
                  </h2>
                  <div className="text-xs space-y-1.5 text-slate-600">
                    <div>Öğrenci No: <strong className="text-slate-900">{child.student_no}</strong></div>
                    <div>T.C. Kimlik: <strong className="text-slate-900">{child.tc_no_masked}</strong></div>
                    <div>Eğitim Programı: <strong className="text-slate-900">{child.program_name || '-'}</strong></div>
                    <div>Eğitim Seviyesi: <strong className="text-slate-900">{child.current_level || '-'}</strong></div>
                    <div>Sınıf / Grup: <strong className="text-slate-900">{child.class_name || '-'}</strong></div>
                    <div>Ders Programı: <strong className="text-slate-900">{child.class_schedule || child.program_schedule || '-'}</strong></div>
                    <div>İlk Kayıt Tarihi: <strong className="text-slate-900">{formatDateTR(child.first_enrollment_date)}</strong></div>
                  </div>
                </div>

                <div className="card space-y-2.5">
                  <h2 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-accent-500" /> Yaklaşan Taksitler
                  </h2>
                  {fin.upcoming_installments.length === 0 ? (
                    <p className="text-xs text-slate-500">Bekleyen taksit bulunmamaktadır.</p>
                  ) : (
                    <div className="space-y-2">
                      {fin.upcoming_installments.slice(0, 4).map((ins: any) => (
                        <div key={ins.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                          <div>
                            <div className="font-bold text-slate-800">{ins.label}</div>
                            <div className="text-slate-500">Vade: {formatDateTR(ins.due_date)}</div>
                          </div>
                          <span className="font-bold text-brand-700">
                            {formatTRY(Math.max(0, ins.amount_kurus - ins.paid_kurus))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card space-y-2.5">
                  <h2 className="font-head text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Bell className="h-4 w-4 text-brand-600" /> Son Duyurular
                  </h2>
                  {data.announcements.length === 0 ? (
                    <p className="text-xs text-slate-500">Yeni duyuru bulunmuyor.</p>
                  ) : (
                    <div className="space-y-2">
                      {data.announcements.slice(0, 3).map((a: any) => (
                        <div key={a.id} className="rounded-xl bg-slate-50 p-2.5 text-xs">
                          <div className="font-bold text-slate-900">{a.title}</div>
                          <div className="text-slate-600 line-clamp-2 mt-0.5">{a.content}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'finance' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="card p-4">
                    <div className="text-xs text-slate-500">Toplam Eğitim Taahhüdü</div>
                    <div className="mt-1 font-head text-lg font-bold text-slate-900">{formatTRY(fin.summary.total_obligation_kurus)}</div>
                  </div>
                  <div className="card p-4">
                    <div className="text-xs text-slate-500">Toplam Ödenen</div>
                    <div className="mt-1 font-head text-lg font-bold text-emerald-700">{formatTRY(fin.summary.paid_total_kurus)}</div>
                  </div>
                  <div className="card p-4">
                    <div className="text-xs text-slate-500">Kalan Borç</div>
                    <div className="mt-1 font-head text-lg font-bold text-rose-700">{formatTRY(fin.summary.remaining_debt_kurus)}</div>
                  </div>
                </div>

                <div className="card space-y-3">
                  <h2 className="font-head text-base font-bold text-slate-900">Taksit Planı</h2>
                  {fin.installments.length === 0 ? (
                    <p className="text-xs text-slate-500">Tanımlı taksit planı bulunmuyor.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 px-3">Taksit</th>
                            <th className="py-2 px-3">Vade Tarihi</th>
                            <th className="py-2 px-3">Tutar</th>
                            <th className="py-2 px-3">Ödenen</th>
                            <th className="py-2 px-3">Kalan</th>
                            <th className="py-2 px-3">Durum</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {fin.installments.map((ins: any) => (
                            <tr key={ins.id}>
                              <td className="py-2 px-3 font-semibold">{ins.label}</td>
                              <td className="py-2 px-3">{formatDateTR(ins.due_date)}</td>
                              <td className="py-2 px-3">{formatTRY(ins.amount_kurus)}</td>
                              <td className="py-2 px-3 text-emerald-700">{formatTRY(ins.paid_kurus)}</td>
                              <td className="py-2 px-3 font-semibold text-rose-700">
                                {formatTRY(Math.max(0, ins.amount_kurus - ins.paid_kurus))}
                              </td>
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
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="card space-y-3">
                  <h2 className="font-head text-base font-bold text-slate-900">Ödeme Geçmişi</h2>
                  {fin.payments.length === 0 ? (
                    <p className="text-xs text-slate-500">Henüz tahsilat kaydı bulunmuyor.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 px-3">Makbuz No</th>
                            <th className="py-2 px-3">Tarih</th>
                            <th className="py-2 px-3">Tutar</th>
                            <th className="py-2 px-3">Yöntem</th>
                            <th className="py-2 px-3">Açıklama</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {fin.payments.map((p: any) => (
                            <tr key={p.id}>
                              <td className="py-2 px-3 font-mono font-semibold">{p.receipt_no}</td>
                              <td className="py-2 px-3">{formatDateTR(p.payment_date)}</td>
                              <td className="py-2 px-3 font-bold text-emerald-700">{formatTRY(p.amount_kurus)}</td>
                              <td className="py-2 px-3">{PAYMENT_METHODS[p.payment_method as keyof typeof PAYMENT_METHODS] || p.payment_method}</td>
                              <td className="py-2 px-3 text-slate-600">{p.description || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'attendance' && (
              <div className="card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-head text-base font-bold text-slate-900">Ders Devam Durumu</h2>
                  <span className="rounded-xl bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                    Toplam {data.attendance.total_lessons} Ders · Katılım: {data.attendance.present_count} (
                    {data.attendance.rate_percent !== null ? `%${data.attendance.rate_percent}` : '-'})
                  </span>
                </div>
                {data.attendance.records.length === 0 ? (
                  <p className="text-xs text-slate-500">Henüz yoklama kaydı girilmemiş.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 px-3">Tarih</th>
                          <th className="py-2 px-3">Ders Saati</th>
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
                )}
              </div>
            )}

            {tab === 'progress' && (
              <div className="space-y-5">
                {latestProgress ? (
                  <>
                    <div className="card space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-head text-base font-bold text-slate-900">
                          Dil Becerileri Gelişim Grafiği (Seviye: {latestProgress.overall_level})
                        </h2>
                        <span className="rounded-xl bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                          Genel Başarı: {latestProgress.general_score} / 100
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {[
                          ['Dinleme (Listening)', latestProgress.listening_score],
                          ['Konuşma (Speaking)', latestProgress.speaking_score],
                          ['Okuma (Reading)', latestProgress.reading_score],
                          ['Yazma (Writing)', latestProgress.writing_score],
                          ['Dil Bilgisi (Grammar)', latestProgress.grammar_score],
                          ['Kelime Bilgisi (Vocabulary)', latestProgress.vocabulary_score]
                        ].map(([lbl, score]) => (
                          <div key={String(lbl)} className="rounded-xl bg-slate-50 p-3.5">
                            <div className="flex justify-between text-xs font-bold text-slate-800 mb-1.5">
                              <span>{lbl}</span>
                              <span>%{score}</span>
                            </div>
                            <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                              <div className="h-full rounded-full bg-brand-600" style={{ width: `${score}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {progressList.length > 1 && (
                      <div className="card space-y-3">
                        <h3 className="font-head text-sm font-bold text-slate-900">Dönemsel Gelişim Trendi</h3>
                        <div className="flex items-end gap-4 h-36 pt-4 px-2">
                          {progressList.map((pr) => (
                            <div key={pr.id} className="flex-1 flex flex-col items-center gap-1">
                              <span className="text-[11px] font-bold text-brand-700">{pr.general_score}</span>
                              <div className="w-full max-w-[44px] bg-brand-600 rounded-t-lg" style={{ height: `${Math.max(12, pr.general_score)}px` }} />
                              <span className="text-[10px] text-slate-500">{formatDateTR(pr.report_date)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="card space-y-3">
                      <h3 className="font-head text-sm font-bold text-slate-900">Değerlendirme Geçmişi</h3>
                      {[...progressList].reverse().map((pr) => (
                        <div key={pr.id} className="rounded-xl border border-slate-200 p-4 space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-bold text-slate-900">Seviye: {pr.overall_level} · Genel Puan: {pr.general_score}</span>
                            <span className="text-slate-500">{formatDateTR(pr.report_date)}</span>
                          </div>
                          {pr.general_evaluation && <div className="text-xs font-semibold text-slate-800">{pr.general_evaluation}</div>}
                          {pr.comment && <p className="text-xs text-slate-600">{pr.comment}</p>}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="card py-12 text-center text-xs text-slate-500">
                    Öğrenciniz için henüz yayınlanmış gelişim değerlendirme raporu bulunmuyor.
                  </div>
                )}
              </div>
            )}

            {tab === 'documents' && (
              <div className="space-y-5">
                <div className="card space-y-3">
                  <h2 className="font-head text-base font-bold text-slate-900">Kayıt Sözleşmeleri</h2>
                  <p className="text-xs text-slate-500">
                    Portal üzerinden verilen dijital ön onay bilgilendirme teyidi niteliğindedir; hukuken geçerli kayıt sözleşmesi kurumumuzda ıslak imza ile tamamlanır.
                  </p>
                  {data.contracts.length === 0 ? (
                    <p className="text-xs text-slate-500">Tanımlı sözleşme bulunmuyor.</p>
                  ) : (
                    <div className="space-y-3">
                      {data.contracts.map((ct: any) => (
                        <div key={ct.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                          <div>
                            <div className="font-bold text-slate-900">
                              {ct.version_title} ({ct.contract_no})
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              Tarih: {formatDateTR(ct.created_at)} · Durum:{' '}
                              <strong className="text-brand-700">
                                {SIGNATURE_MODES[ct.signature_mode as keyof typeof SIGNATURE_MODES] || ct.signature_mode}
                              </strong>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {ct.document_id && (
                              <a
                                href={`/portal/api/contracts/documents/${ct.document_id}/download`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary py-1.5 px-3 text-xs"
                              >
                                <Download className="h-3.5 w-3.5" /> PDF Görüntüle
                              </a>
                            )}
                            {!ct.digital_confirmed_at && ct.signature_mode !== 'WET_SIGNATURE_COMPLETED' && (
                              <button
                                type="button"
                                onClick={() => handleDigitalConfirm(ct.id)}
                                className="btn-primary py-1.5 px-3 text-xs"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Dijital Ön Onay Ver
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card space-y-3">
                  <h2 className="font-head text-base font-bold text-slate-900">Öğrenci Belgeleri</h2>
                  {data.documents.length === 0 ? (
                    <p className="text-xs text-slate-500">Paylaşılan belge bulunmuyor.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {data.documents.map((d: any) => (
                        <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs">
                          <div>
                            <div className="font-bold text-slate-900">{d.title}</div>
                            <div className="text-slate-500">{formatDateTR(d.created_at)}</div>
                          </div>
                          <a
                            href={`/portal/api/contracts/documents/${d.id}/download`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-secondary py-1.5 px-3 text-xs"
                          >
                            <Download className="h-3.5 w-3.5" /> İndir
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'announcements' && (
              <div className="card space-y-3">
                <h2 className="font-head text-base font-bold text-slate-900">Kurum Duyuruları</h2>
                {data.announcements.length === 0 ? (
                  <p className="text-xs text-slate-500">Yayınlanmış duyuru bulunmuyor.</p>
                ) : (
                  <div className="space-y-3">
                    {data.announcements.map((a: any) => (
                      <div key={a.id} className="rounded-xl border border-slate-200 p-4 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="rounded bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">{a.category}</span>
                          <span className="text-[11px] text-slate-400">{formatDateTR(a.published_at)}</span>
                        </div>
                        <h3 className="font-head text-sm font-bold text-slate-900">{a.title}</h3>
                        <p className="text-xs text-slate-600 whitespace-pre-line">{a.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
