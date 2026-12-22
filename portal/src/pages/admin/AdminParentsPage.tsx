import { CheckCircle2, Copy, Edit3, KeyRound, Plus, Search, UserCheck, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatDateTR } from '../../../shared/constants';
import { apiFetch } from '../../lib/api';

export function AdminParentsPage() {
  const [parents, setParents] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [inviteLink, setInviteLink] = useState('');
  const [toast, setToast] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingParent, setEditingParent] = useState<any>(null);
  const [form, setForm] = useState({
    full_name: '',
    tc_no: '',
    phone: '',
    email: '',
    occupation: '',
    address: '',
    notes: '',
    relation_type: 'Veli',
    create_account: false,
    password: '',
    student_ids: [] as string[]
  });

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 4000);
  };

  const load = async (search = q) => {
    setLoading(true);
    try {
      const [pRes, sRes] = await Promise.all([
        apiFetch(`/parents${search ? `?q=${encodeURIComponent(search)}` : ''}`),
        apiFetch('/students')
      ]);
      setParents(pRes.parents || []);
      setStudents(sRes.students || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditingParent(null);
    setForm({
      full_name: '',
      tc_no: '',
      phone: '',
      email: '',
      occupation: '',
      address: '',
      notes: '',
      relation_type: 'Veli',
      create_account: false,
      password: '',
      student_ids: []
    });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditingParent(p);
    setForm({
      full_name: p.full_name || '',
      tc_no: p.tc_no || '',
      phone: p.phone || '',
      email: p.email || '',
      occupation: p.occupation || '',
      address: p.address || '',
      notes: p.notes || '',
      relation_type: 'Veli',
      create_account: false,
      password: '',
      student_ids: []
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingParent) {
        await apiFetch(`/parents/${editingParent.id}`, { method: 'PUT', json: form });
        notify('Veli bilgileri güncellendi.');
      } else {
        const res = await apiFetch('/parents', { method: 'POST', json: form });
        if (res.invite_url) {
          setInviteLink(`${window.location.origin}${res.invite_url}`);
        }
        notify('Yeni veli kaydı oluşturuldu.');
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateAccount = async (p: any) => {
    const email = window.prompt('Veli giriş e-posta adresi:', p.email || '');
    if (!email) return;
    const password = window.prompt('Başlangıç parolası (boş bırakılırsa davet bağlantısı ile veli belirler):', '') || '';
    try {
      const res = await apiFetch(`/parents/${p.id}/create-account`, {
        method: 'POST',
        json: { email, password: password || undefined }
      });
      if (res.invite_url) setInviteLink(`${window.location.origin}${res.invite_url}`);
      notify(`${p.full_name} için Veli Portalı hesabı aktif edildi.`);
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleInviteLink = async (p: any) => {
    try {
      const res = await apiFetch(`/parents/${p.id}/invite-link`, { method: 'POST', json: {} });
      if (res.invite_url) {
        const full = `${window.location.origin}${res.invite_url}`;
        setInviteLink(full);
        navigator.clipboard?.writeText(full).catch(() => {});
        notify('Parola belirleme / davet bağlantısı kopyalandı.');
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const toggleStudentSelection = (sid: string) => {
    setForm((prev) => ({
      ...prev,
      student_ids: prev.student_ids.includes(sid)
        ? prev.student_ids.filter((x) => x !== sid)
        : [...prev.student_ids, sid]
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Veli Yönetimi</h1>
          <p className="text-sm text-slate-500">
            Veli iletişim kayıtlarını yönetin, bir veliye birden fazla öğrenci bağlayın ve dilediğiniz zaman Veli Portalı hesabı açın.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary text-xs">
          <Plus className="h-4 w-4" /> Yeni Veli Kaydı Ekle
        </button>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {toast}
        </div>
      )}

      {inviteLink && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-brand-900">Veli Davet / Parola Belirleme Bağlantısı:</div>
            <code className="mt-1 block break-all rounded bg-white px-2.5 py-1.5 text-brand-700">{inviteLink}</code>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(inviteLink);
              notify('Bağlantı kopyalandı.');
            }}
            className="btn-primary text-xs py-2"
          >
            <Copy className="h-3.5 w-3.5" /> Bağlantıyı Kopyala
          </button>
        </div>
      )}

      <div className="card space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(q);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              className="input pl-9"
              placeholder="Veli adı, telefon, e-posta veya bağlı öğrenci adına göre ara..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-secondary text-xs">Ara</button>
        </form>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Veli kayıtları yükleniyor...</div>
        ) : parents.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">Kayıtlı veli bulunamadı.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3">Veli Adı Soyadı</th>
                  <th className="py-2.5 px-3">Telefon / E-posta</th>
                  <th className="py-2.5 px-3">T.C. (Maskeli)</th>
                  <th className="py-2.5 px-3">Bağlı Öğrenciler</th>
                  <th className="py-2.5 px-3">Portal Hesap Durumu</th>
                  <th className="py-2.5 px-3">Son Giriş</th>
                  <th className="py-2.5 px-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parents.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{p.full_name}</div>
                      {p.occupation && <div className="text-[11px] text-slate-500">{p.occupation}</div>}
                    </td>
                    <td className="py-3 px-3">
                      <div>{p.phone || '-'}</div>
                      <div className="text-slate-500">{p.email || '-'}</div>
                    </td>
                    <td className="py-3 px-3 font-mono">{p.tc_no_masked}</td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-0.5 font-bold text-brand-700">
                        <Users className="h-3 w-3" /> {p.student_count} Öğrenci
                      </span>
                      {p.student_names && <div className="mt-1 text-[11px] text-slate-600">{p.student_names}</div>}
                    </td>
                    <td className="py-3 px-3">
                      {p.has_account ? (
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                          Portal Hesabı Aktif
                        </span>
                      ) : (
                        <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                          Sadece Bilgi (Hesapsız)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-500">{p.last_login_at ? formatDateTR(p.last_login_at) : '-'}</td>
                    <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                      {!p.has_account ? (
                        <button
                          type="button"
                          onClick={() => handleCreateAccount(p)}
                          className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-700"
                        >
                          <UserCheck className="h-3.5 w-3.5" /> Hesap Aç
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleInviteLink(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Davet Linki
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Düzenle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Veli Ekle / Düzenle Modalı */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-head text-lg font-bold text-slate-900">
                {editingParent ? 'Veli Bilgilerini Düzenle' : 'Yeni Veli Kaydı Oluştur'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Ad Soyad *</label>
                <input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>
              <div>
                <label className="label">T.C. Kimlik Numarası</label>
                <input className="input" maxLength={11} value={form.tc_no} onChange={(e) => setForm({ ...form, tc_no: e.target.value })} />
              </div>
              <div>
                <label className="label">Telefon</label>
                <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="label">E-posta</label>
                <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className="label">Meslek</label>
                <input className="input" value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} />
              </div>
              <div>
                <label className="label">Yakınlık Derecesi</label>
                <input className="input" value={form.relation_type} onChange={(e) => setForm({ ...form, relation_type: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Adres</label>
                <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
            </div>

            {!editingParent && (
              <>
                <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={form.create_account}
                      onChange={(e) => setForm({ ...form, create_account: e.target.checked })}
                    />
                    Veli Portalı giriş hesabı oluştur (İşaretlenmezse yalnızca veli kartı oluşturulur)
                  </label>
                  {form.create_account && (
                    <div>
                      <label className="label">Başlangıç Parolası (Opsiyonel)</label>
                      <input
                        className="input"
                        placeholder="Boş bırakırsanız davet bağlantısı üretilir"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                      />
                    </div>
                  )}
                </div>

                {students.length > 0 && (
                  <div>
                    <label className="label">Öğrencilerle İlişkilendir (Birden Fazla Seçilebilir)</label>
                    <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 p-2 space-y-1">
                      {students.map((st) => (
                        <label key={st.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={form.student_ids.includes(st.id)}
                            onChange={() => toggleStudentSelection(st.id)}
                          />
                          <span className="font-semibold">{st.full_name}</span>
                          <span className="text-slate-400">({st.student_no})</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary text-xs">İptal</button>
              <button type="submit" className="btn-primary text-xs">Kaydet</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
