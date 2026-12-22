import { AlertCircle, CheckCircle2, Clock, CreditCard, FilePlus2, Plus, X, XCircle } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DISCOUNT_TYPES, formatDateTR, formatTRY, PAYMENT_METHODS } from '../../../shared/constants';
import { apiFetch } from '../../lib/api';

export function AdminFinancePage() {
  const [tab, setTab] = useState<'payments' | 'plans' | 'overdue' | 'opening'>('payments');
  const [data, setData] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const [modalMode, setModalMode] = useState<'payment' | 'plan' | 'opening' | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [payForm, setPayForm] = useState({
    student_id: '',
    amount_tl: '',
    payment_date: new Date().toISOString().slice(0, 10),
    payment_method: 'CASH',
    is_historical: false,
    description: ''
  });

  const [planForm, setPlanForm] = useState({
    student_id: '',
    title: '2026-2027 Eğitim Dönemi Planı',
    is_historical: false,
    tuition_fee_tl: '',
    book_fee_tl: '0',
    scholarship_rate: '0',
    discount_type: '',
    discount_amount_tl: '0',
    down_payment_tl: '0',
    installment_count: '8',
    first_due_date: new Date().toISOString().slice(0, 10)
  });

  const [obForm, setObForm] = useState({
    student_id: '',
    period_label: 'Önceki Dönemden Devreden Borç',
    amount_tl: '',
    effective_date: new Date().toISOString().slice(0, 10),
    description: ''
  });

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 4000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const [fRes, sRes] = await Promise.all([apiFetch('/finance/overview'), apiFetch('/students')]);
      setData(fRes);
      setStudents(sRes.students || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/finance/payments', { method: 'POST', json: payForm });
      setModalMode(null);
      setPayForm({ ...payForm, amount_tl: '', description: '' });
      notify(payForm.is_historical ? 'Geçmiş tarihli tahsilat kaydedildi.' : 'Tahsilat kaydedildi.');
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const submitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/finance/plans', { method: 'POST', json: planForm });
      setModalMode(null);
      notify('Ödeme planı oluşturuldu.');
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const submitOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/finance/opening-balances', { method: 'POST', json: obForm });
      setModalMode(null);
      setObForm({ ...obForm, amount_tl: '', description: '' });
      notify('Açılış / devreden borç bakiyesi tanımlandı.');
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const submitCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelId) return;
    try {
      await apiFetch(`/finance/payments/${cancelId}/cancel`, {
        method: 'POST',
        json: { reason: cancelReason }
      });
      setCancelId(null);
      setCancelReason('');
      notify('Tahsilat silinmeden gerekçeli olarak iptal edildi.');
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Ödeme, Plan ve Tahsilat Yönetimi</h1>
          <p className="text-sm text-slate-500">
            Ödeme planları, kısmi ve geçmiş tarihli tahsilatlar, açılış/devreden borç bakiyeleri ve gerekçeli düzeltme işlemleri.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setModalMode('payment')} className="btn-accent text-xs">
            <CreditCard className="h-4 w-4" /> Tahsilat Kaydet
          </button>
          <button type="button" onClick={() => setModalMode('plan')} className="btn-primary text-xs">
            <FilePlus2 className="h-4 w-4" /> Ödeme Planı Oluştur
          </button>
          <button type="button" onClick={() => setModalMode('opening')} className="btn-secondary text-xs">
            <Clock className="h-4 w-4" /> Açılış Borcu Tanımla
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {toast}
        </div>
      )}

      {data?.kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="card p-4">
            <div className="text-[11px] text-slate-500">Bu Ay Tahsilat (Güncel)</div>
            <div className="mt-1 font-head text-base font-bold text-emerald-700">{formatTRY(data.kpis.this_month_collected_kurus)}</div>
          </div>
          <div className="card p-4">
            <div className="text-[11px] text-slate-500">Toplam Güncel Tahsilat</div>
            <div className="mt-1 font-head text-base font-bold text-slate-900">{formatTRY(data.kpis.total_current_collected_kurus)}</div>
          </div>
          <div className="card p-4">
            <div className="text-[11px] text-slate-500">Geçmiş Tahsilat Kayıtları</div>
            <div className="mt-1 font-head text-base font-bold text-sky-700">{formatTRY(data.kpis.total_historical_collected_kurus)}</div>
          </div>
          <div className="card p-4 border-amber-200 bg-amber-50/40">
            <div className="text-[11px] text-amber-800">Devreden Açılış Borcu</div>
            <div className="mt-1 font-head text-base font-bold text-amber-900">{formatTRY(data.kpis.total_opening_debt_kurus)}</div>
          </div>
          <div className="card p-4">
            <div className="text-[11px] text-slate-500">Toplam Kalan Alacak</div>
            <div className="mt-1 font-head text-base font-bold text-brand-700">{formatTRY(data.kpis.total_receivable_kurus)}</div>
          </div>
          <div className="card p-4 border-rose-200 bg-rose-50/40">
            <div className="text-[11px] text-rose-800">Gecikmiş Taksitler</div>
            <div className="mt-1 font-head text-base font-bold text-rose-700">{formatTRY(data.kpis.total_overdue_kurus)}</div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          ['payments', 'Tahsilat Hareketleri'],
          ['plans', 'Ödeme Planları'],
          ['overdue', 'Gecikmiş Taksitler'],
          ['opening', 'Açılış / Devreden Bakiyeler']
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k as any)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === k ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {cancelId && (
        <form onSubmit={submitCancel} className="rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-2">
          <div className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4" /> Tahsilatı Silmeden Gerekçeli İptal / Düzeltme
          </div>
          <input
            className="input"
            required
            minLength={4}
            placeholder="İptal gerekçesini yazın (en az 4 karakter)..."
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary bg-rose-600 hover:bg-rose-700 text-xs py-1.5">İptali Kaydet</button>
            <button type="button" onClick={() => setCancelId(null)} className="btn-secondary text-xs py-1.5">Vazgeç</button>
          </div>
        </form>
      )}

      <div className="card">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Finans verileri yükleniyor...</div>
        ) : tab === 'payments' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Makbuz No</th>
                  <th className="py-2.5 px-3">Tarih</th>
                  <th className="py-2.5 px-3">Öğrenci</th>
                  <th className="py-2.5 px-3">Tutar</th>
                  <th className="py-2.5 px-3">Yöntem</th>
                  <th className="py-2.5 px-3">Kapsam</th>
                  <th className="py-2.5 px-3">Açıklama</th>
                  <th className="py-2.5 px-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.payments || []).map((py: any) => (
                  <tr key={py.id} className={py.record_status === 'CANCELLED' ? 'opacity-60 line-through bg-rose-50/30' : ''}>
                    <td className="py-2.5 px-3 font-mono font-semibold">{py.receipt_no}</td>
                    <td className="py-2.5 px-3">{formatDateTR(py.payment_date)}</td>
                    <td className="py-2.5 px-3">
                      <Link to={`/admin/students/${py.student_id}`} className="font-bold text-brand-700 hover:underline">
                        {py.student_name}
                      </Link>
                      <div className="text-[11px] text-slate-400">{py.student_no}</div>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{formatTRY(py.amount_kurus)}</td>
                    <td className="py-2.5 px-3">{PAYMENT_METHODS[py.payment_method as keyof typeof PAYMENT_METHODS] || py.payment_method}</td>
                    <td className="py-2.5 px-3">
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${py.is_historical ? 'bg-sky-50 text-sky-800' : 'bg-emerald-50 text-emerald-800'}`}>
                        {py.is_historical ? 'Geçmiş Tahsilat' : 'Güncel Tahsilat'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {py.description}
                      {py.record_status === 'CANCELLED' && <span className="ml-1 text-rose-700">(İptal: {py.cancel_reason})</span>}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {py.record_status === 'VALID' && (
                        <button
                          type="button"
                          onClick={() => setCancelId(py.id)}
                          className="inline-flex items-center gap-1 text-rose-600 font-semibold hover:underline"
                        >
                          <XCircle className="h-3.5 w-3.5" /> İptal Et
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'plans' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Plan No</th>
                  <th className="py-2.5 px-3">Öğrenci</th>
                  <th className="py-2.5 px-3">Eğitim + Kitap</th>
                  <th className="py-2.5 px-3">Burs / İndirim</th>
                  <th className="py-2.5 px-3">Net Toplam</th>
                  <th className="py-2.5 px-3">Ödenen</th>
                  <th className="py-2.5 px-3">Kalan</th>
                  <th className="py-2.5 px-3">Taksit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.plans || []).map((pl: any) => (
                  <tr key={pl.id}>
                    <td className="py-2.5 px-3 font-mono font-bold">{pl.plan_no}</td>
                    <td className="py-2.5 px-3">
                      <Link to={`/admin/students/${pl.student_id}`} className="font-bold text-brand-700 hover:underline">
                        {pl.student_name}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3">{formatTRY((pl.tuition_fee_kurus || 0) + (pl.book_fee_kurus || 0))}</td>
                    <td className="py-2.5 px-3">
                      Burs %{pl.scholarship_rate || 0} ({formatTRY(pl.scholarship_amount_kurus)}) · İnd: {formatTRY(pl.discount_amount_kurus)}
                    </td>
                    <td className="py-2.5 px-3 font-bold">{formatTRY(pl.net_total_kurus)}</td>
                    <td className="py-2.5 px-3 text-emerald-700 font-semibold">{formatTRY(pl.paid_kurus)}</td>
                    <td className="py-2.5 px-3 text-rose-700 font-semibold">
                      {formatTRY(Math.max(0, (pl.net_total_kurus || 0) - (pl.paid_kurus || 0)))}
                    </td>
                    <td className="py-2.5 px-3">{pl.installment_count} Taksit</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'overdue' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Öğrenci</th>
                  <th className="py-2.5 px-3">Veli Telefonu</th>
                  <th className="py-2.5 px-3">Taksit</th>
                  <th className="py-2.5 px-3">Vade Tarihi</th>
                  <th className="py-2.5 px-3">Kalan Gecikmiş Tutar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.overdue_installments || []).map((ins: any) => (
                  <tr key={ins.id}>
                    <td className="py-2.5 px-3">
                      <Link to={`/admin/students/${ins.student_id}`} className="font-bold text-brand-700 hover:underline">
                        {ins.student_name} ({ins.student_no})
                      </Link>
                    </td>
                    <td className="py-2.5 px-3">{ins.parent_phone || '-'}</td>
                    <td className="py-2.5 px-3 font-semibold">{ins.label}</td>
                    <td className="py-2.5 px-3 text-rose-700 font-semibold">{formatDateTR(ins.due_date)}</td>
                    <td className="py-2.5 px-3 font-bold text-rose-700">
                      {formatTRY(Math.max(0, ins.amount_kurus - ins.paid_kurus))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Öğrenci</th>
                  <th className="py-2.5 px-3">Başlık</th>
                  <th className="py-2.5 px-3">Geçerlilik Tarihi</th>
                  <th className="py-2.5 px-3">Devreden Borç</th>
                  <th className="py-2.5 px-3">Açıklama</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.opening_balances || []).map((ob: any) => (
                  <tr key={ob.id}>
                    <td className="py-2.5 px-3">
                      <Link to={`/admin/students/${ob.student_id}`} className="font-bold text-brand-700 hover:underline">
                        {ob.student_name} ({ob.student_no})
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{ob.period_label}</td>
                    <td className="py-2.5 px-3">{formatDateTR(ob.effective_date)}</td>
                    <td className="py-2.5 px-3 font-bold text-amber-800">{formatTRY(ob.amount_kurus)}</td>
                    <td className="py-2.5 px-3 text-slate-500">{ob.description || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modallar */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h2 className="font-head text-lg font-bold text-slate-900">
                {modalMode === 'payment'
                  ? 'Tahsilat / Geçmiş Ödeme Kaydet'
                  : modalMode === 'plan'
                    ? 'Yeni Ödeme Planı Oluştur'
                    : 'Açılış / Devreden Borç Bakiyesi Tanımla'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalMode === 'payment' && (
              <form onSubmit={submitPayment} className="space-y-3">
                <div>
                  <label className="label">Öğrenci *</label>
                  <select className="input" required value={payForm.student_id} onChange={(e) => setPayForm({ ...payForm, student_id: e.target.value })}>
                    <option value="">Öğrenci Seçin...</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.full_name} ({st.student_no}) · Kalan: {formatTRY(st.remaining_debt_kurus)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Tutar (₺) *</label>
                    <input className="input" required placeholder="5000" value={payForm.amount_tl} onChange={(e) => setPayForm({ ...payForm, amount_tl: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Ödeme Tarihi</label>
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
                  <label className="label">Açıklama</label>
                  <input className="input" value={payForm.description} onChange={(e) => setPayForm({ ...payForm, description: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 rounded-xl bg-sky-50 p-3 text-xs font-medium text-sky-900">
                  <input type="checkbox" checked={payForm.is_historical} onChange={(e) => setPayForm({ ...payForm, is_historical: e.target.checked })} />
                  Geçmiş dönem tahsilatı olarak kaydet (Yeni dönem aylık tahsilatıyla karıştırılmaz)
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalMode(null)} className="btn-secondary text-xs">İptal</button>
                  <button type="submit" className="btn-accent text-xs">Tahsilatı Kaydet</button>
                </div>
              </form>
            )}

            {modalMode === 'plan' && (
              <form onSubmit={submitPlan} className="space-y-3">
                <div>
                  <label className="label">Öğrenci *</label>
                  <select className="input" required value={planForm.student_id} onChange={(e) => setPlanForm({ ...planForm, student_id: e.target.value })}>
                    <option value="">Öğrenci Seçin...</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>{st.full_name} ({st.student_no})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Eğitim Ücreti (₺) *</label>
                    <input className="input" required value={planForm.tuition_fee_tl} onChange={(e) => setPlanForm({ ...planForm, tuition_fee_tl: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Kitap Ücreti (₺)</label>
                    <input className="input" value={planForm.book_fee_tl} onChange={(e) => setPlanForm({ ...planForm, book_fee_tl: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Burs Yüzdesi (%)</label>
                    <input type="number" className="input" value={planForm.scholarship_rate} onChange={(e) => setPlanForm({ ...planForm, scholarship_rate: e.target.value })} />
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
                    <label className="label">İlk Vade Tarihi</label>
                    <input type="date" className="input" value={planForm.first_due_date} onChange={(e) => setPlanForm({ ...planForm, first_due_date: e.target.value })} />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalMode(null)} className="btn-secondary text-xs">İptal</button>
                  <button type="submit" className="btn-primary text-xs">Planı Oluştur</button>
                </div>
              </form>
            )}

            {modalMode === 'opening' && (
              <form onSubmit={submitOpening} className="space-y-3">
                <div>
                  <label className="label">Öğrenci *</label>
                  <select className="input" required value={obForm.student_id} onChange={(e) => setObForm({ ...obForm, student_id: e.target.value })}>
                    <option value="">Öğrenci Seçin...</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>{st.full_name} ({st.student_no})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Bakiye Başlığı</label>
                  <input className="input" value={obForm.period_label} onChange={(e) => setObForm({ ...obForm, period_label: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Devreden Borç (₺) *</label>
                    <input className="input" required value={obForm.amount_tl} onChange={(e) => setObForm({ ...obForm, amount_tl: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Tarih</label>
                    <input type="date" className="input" value={obForm.effective_date} onChange={(e) => setObForm({ ...obForm, effective_date: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="label">Açıklama</label>
                  <input className="input" value={obForm.description} onChange={(e) => setObForm({ ...obForm, description: e.target.value })} />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalMode(null)} className="btn-secondary text-xs">İptal</button>
                  <button type="submit" className="btn-primary text-xs">Bakiyeyi Kaydet</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
