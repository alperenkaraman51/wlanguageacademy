import { AlertCircle, CheckCircle2, ChevronDown, Download, FileSpreadsheet, RotateCcw, Upload } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatDateTR, formatTRY } from '../../../shared/constants';
import { apiFetch, fileToBase64 } from '../../lib/api';

const PRIMARY_IMPORT_FIELDS = [
  { key: 'full_name', label: 'ÖĞRENCİ ADI SOYADI *' },
  { key: 'enrollment_date', label: 'KAYIT BAŞLANGIÇ' },
  { key: 'enrollment_end_date', label: 'KAYIT BİTİŞ' }
];

const EXTRA_IMPORT_FIELDS = [
  { key: 'first_name', label: 'Öğrenci Adı (Ayrı Sütun)' },
  { key: 'last_name', label: 'Öğrenci Soyadı (Ayrı Sütun)' },
  { key: 'student_tc', label: 'Öğrenci T.C. Kimlik No' },
  { key: 'birth_date', label: 'Doğum Tarihi' },
  { key: 'mother_name', label: 'Anne Adı' },
  { key: 'father_name', label: 'Baba Adı' },
  { key: 'school_name', label: 'Okul' },
  { key: 'level', label: 'Eğitim Seviyesi' },
  { key: 'program_name', label: 'Eğitim Programı' },
  { key: 'status', label: 'Öğrenci Durumu' },
  { key: 'parent_first_name', label: 'Veli Adı' },
  { key: 'parent_last_name', label: 'Veli Soyadı' },
  { key: 'parent_phone', label: 'Veli Telefonu' },
  { key: 'parent_email', label: 'Veli E-posta' },
  { key: 'parent_tc', label: 'Veli T.C. Kimlik No' },
  { key: 'tuition_fee', label: 'Eğitim Ücreti' },
  { key: 'book_fee', label: 'Kitap Ücreti' },
  { key: 'scholarship_rate', label: 'Burs Yüzdesi' },
  { key: 'discount_amount', label: 'İndirim' },
  { key: 'down_payment', label: 'Peşinat' },
  { key: 'paid_amount', label: 'Ödenen Tutar' },
  { key: 'remaining_debt', label: 'Kalan Borç' },
  { key: 'class_name', label: 'Sınıf' },
  { key: 'notes', label: 'Açıklama' }
];

export function AdminExcelImportPage() {
  const [preview, setPreview] = useState<any>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [showExtraMapping, setShowExtraMapping] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [commitResult, setCommitResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

  const loadHistory = () => {
    apiFetch('/imports/history')
      .then((r) => setHistory(r.batches || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCommitResult(null);
    setBusy(true);
    try {
      const b64 = await fileToBase64(file);
      const res = await apiFetch('/imports/preview', {
        method: 'POST',
        json: { filename: file.name, file_base64: b64 }
      });
      setPreview(res);
      setMapping(res.column_mapping || {});
      setRows(
        (res.rows || []).map((r: any) => ({
          ...r,
          action: r.row_status === 'VALID' ? 'IMPORT' : 'SKIP'
        }))
      );
    } catch (err: any) {
      setError(err?.message || 'Dosya okunamadı.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const reRunMapping = async () => {
    if (!preview) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch('/imports/preview', {
        method: 'POST',
        json: {
          filename: preview.filename,
          headers: preview.headers,
          raw_rows: preview.raw_rows,
          column_mapping: mapping
        }
      });
      setPreview(res);
      setRows(
        (res.rows || []).map((r: any) => ({
          ...r,
          action: r.row_status === 'VALID' ? 'IMPORT' : 'SKIP'
        }))
      );
    } catch (err: any) {
      setError(err?.message || 'Ön izleme yenilenemedi.');
    } finally {
      setBusy(false);
    }
  };

  const updateRowField = (idx: number, key: string, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const nextNorm = { ...r.normalized, [key]: value };
        const hasNames = Boolean(String(nextNorm.first_name || '').trim() && String(nextNorm.last_name || '').trim());
        return {
          ...r,
          normalized: nextNorm,
          row_status: hasNames && r.duplicate_kind !== 'EXACT_TC' ? 'VALID' : r.row_status,
          action: hasNames && r.duplicate_kind !== 'EXACT_TC' ? 'IMPORT' : r.action
        };
      })
    );
  };

  const handleCommit = async () => {
    if (!preview?.batch_id) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch(`/imports/${preview.batch_id}/commit`, {
        method: 'POST',
        json: { rows }
      });
      setCommitResult(res.summary);
      setPreview(null);
      loadHistory();
    } catch (err: any) {
      setError(err?.message || 'Aktarım tamamlanamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (batchId: string) => {
    if (!window.confirm('Bu Excel aktarım grubundaki kayıtları kontrollü olarak geri almak istediğinize emin misiniz?')) return;
    setBusy(true);
    try {
      await apiFetch(`/imports/${batchId}/rollback`, { method: 'POST' });
      loadHistory();
    } catch (err: any) {
      alert(err?.message || 'Geri alma başarısız.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl font-bold text-slate-900">Excel ve CSV ile Toplu Öğrenci Aktarımı</h1>
          <p className="text-sm text-slate-500">
            Standart format: <strong>ÖĞRENCİ ADI SOYADI · KAYIT BAŞLANGIÇ · KAYIT BİTİŞ</strong> (birleştirilmiş kardeş tarih hücreleri otomatik tanınır).
          </p>
        </div>
        <a href="/portal/api/imports/template" className="btn-secondary text-xs">
          <Download className="h-4 w-4 text-emerald-600" /> Standart Excel Şablonunu İndir (.xlsx)
        </a>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {commitResult && (
        <div className="card border-emerald-200 bg-emerald-50/60">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            <div>
              <h2 className="font-head text-lg font-bold text-slate-900">Toplu Aktarım Tamamlandı!</h2>
              <p className="text-xs text-slate-600">
                Başarılı: <strong>{commitResult.imported}</strong> · Mükerrer Engellenen: <strong>{commitResult.duplicate}</strong> · Atlanan: <strong>{commitResult.skipped}</strong> · Hatalı: <strong>{commitResult.error}</strong>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Dosya Yükleme Alanı */}
      {!preview && (
        <div className="card border-dashed border-2 border-brand-200 bg-brand-50/30 p-8 text-center">
          <FileSpreadsheet className="mx-auto h-12 w-12 text-brand-600" />
          <h2 className="mt-3 font-head text-lg font-bold text-slate-900">Excel (.xlsx) veya CSV Dosyanızı Yükleyin</h2>
          <p className="mt-1 text-xs text-slate-500 max-w-lg mx-auto">
            <strong>ÖĞRENCİ ADI SOYADI</strong>, <strong>KAYIT BAŞLANGIÇ</strong> ve <strong>KAYIT BİTİŞ</strong> sütunları otomatik eşleştirilir; aktarım öncesinde ön izleme ve mükerrer kontrolü gösterilir.
          </p>
          <label className="btn-primary mt-5 cursor-pointer">
            <Upload className="h-4 w-4" /> {busy ? 'Analiz Ediliyor…' : 'Dosya Seç (.xlsx / .csv)'}
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} disabled={busy} />
          </label>
        </div>
      )}

      {/* Sütun Eşleştirme & Dry-Run Ön İzleme */}
      {preview && (
        <div className="space-y-5">
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-head text-base font-bold text-slate-900">1. Otomatik Sütun Eşleştirme ({preview.filename})</h2>
                <p className="text-xs text-slate-500">Standart 3 sütun otomatik tanındı. Gerekirse sütun eşleştirmesini değiştirebilirsiniz.</p>
              </div>
              <button type="button" onClick={reRunMapping} disabled={busy} className="btn-secondary text-xs">
                Eşleştirmeyi Yeniden Uygula
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {PRIMARY_IMPORT_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="label text-[11px]">{f.label}</label>
                  <select
                    className="input py-1.5 text-xs font-semibold"
                    value={mapping[f.key] || ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                  >
                    <option value="">-- Eşleştirilmedi --</option>
                    {(preview.headers || []).map((h: string) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowExtraMapping((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showExtraMapping ? 'rotate-180' : ''}`} />
                {showExtraMapping ? 'Ek / Detay Sütun Eşleştirmelerini Gizle' : 'İsteğe Bağlı Ek Sütunları Göster (T.C., Program, Veli, Ücret vb.)'}
              </button>
              {showExtraMapping && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {EXTRA_IMPORT_FIELDS.map((f) => (
                    <div key={f.key}>
                      <label className="label text-[11px]">{f.label}</label>
                      <select
                        className="input py-1.5 text-xs"
                        value={mapping[f.key] || ''}
                        onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                      >
                        <option value="">-- Eşleştirilmedi --</option>
                        {(preview.headers || []).map((h: string) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Ön İzleme Özeti & Tablo */}
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold">Toplam: {rows.length}</span>
                <span className="rounded-full bg-emerald-50 text-emerald-700 px-3 py-1 font-semibold">
                  Aktarılacak: {rows.filter((r) => r.action === 'IMPORT').length}
                </span>
                <span className="rounded-full bg-amber-50 text-amber-700 px-3 py-1 font-semibold">
                  Mükerrer Uyarısı: {rows.filter((r) => r.row_status === 'DUPLICATE').length}
                </span>
                <span className="rounded-full bg-rose-50 text-rose-700 px-3 py-1 font-semibold">
                  Hatalı Satır: {rows.filter((r) => r.row_status === 'ERROR').length}
                </span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPreview(null)} className="btn-secondary text-xs">İptal</button>
                <button type="button" onClick={handleCommit} disabled={busy} className="btn-primary text-xs">
                  {busy ? 'Aktarılıyor…' : 'Onayla ve Veritabanına Aktar'}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="p-2.5">Satır</th>
                    <th className="p-2.5">Durum / Kontrol</th>
                    <th className="p-2.5">Öğrenci Adı *</th>
                    <th className="p-2.5">Öğrenci Soyadı *</th>
                    <th className="p-2.5">Kayıt Başlangıç</th>
                    <th className="p-2.5">Kayıt Bitiş</th>
                    <th className="p-2.5">Ek Bilgi</th>
                    <th className="p-2.5">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, idx) => (
                    <tr key={r.row_number} className={r.row_status === 'ERROR' ? 'bg-rose-50/50' : r.row_status === 'DUPLICATE' ? 'bg-amber-50/50' : ''}>
                      <td className="p-2.5 font-bold">#{r.row_number}</td>
                      <td className="p-2.5 max-w-[230px]">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            r.row_status === 'VALID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.row_status === 'DUPLICATE'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.row_status === 'VALID' ? 'GEÇERLİ' : r.row_status === 'DUPLICATE' ? 'MÜKERRER' : 'HATALI'}
                        </span>
                        {r.issues?.length > 0 && (
                          <div className="mt-1 text-[11px] text-rose-700">{r.issues.join(' ')}</div>
                        )}
                      </td>
                      <td className="p-2.5">
                        <input
                          className="input py-1 px-2 text-xs w-32"
                          value={r.normalized.first_name || ''}
                          onChange={(e) => updateRowField(idx, 'first_name', e.target.value)}
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          className="input py-1 px-2 text-xs w-28"
                          value={r.normalized.last_name || ''}
                          onChange={(e) => updateRowField(idx, 'last_name', e.target.value)}
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="date"
                          className="input py-1 px-2 text-xs w-36"
                          value={r.normalized.enrollment_date || ''}
                          onChange={(e) => updateRowField(idx, 'enrollment_date', e.target.value)}
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="date"
                          className="input py-1 px-2 text-xs w-36"
                          value={r.normalized.enrollment_end_date || ''}
                          onChange={(e) => updateRowField(idx, 'enrollment_end_date', e.target.value)}
                        />
                      </td>
                      <td className="p-2.5 text-slate-500">
                        {r.normalized.program_label || r.normalized.parent_full_name || (r.normalized.tuition_kurus ? formatTRY(r.normalized.tuition_kurus) : '-')}
                      </td>
                      <td className="p-2.5">
                        <select
                          className="input py-1 px-2 text-xs w-28"
                          value={r.action}
                          disabled={r.duplicate_kind === 'EXACT_TC'}
                          onChange={(e) =>
                            setRows((arr) => arr.map((x, i) => (i === idx ? { ...x, action: e.target.value } : x)))
                          }
                        >
                          <option value="IMPORT">Aktar</option>
                          <option value="SKIP">Atla</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Aktarım Geçmişi & Kontrollü Geri Alma */}
      <div className="card">
        <h2 className="font-head text-base font-bold text-slate-900 mb-3">Geçmiş Excel / CSV Aktarımları</h2>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">Henüz tamamlanmış bir toplu aktarım bulunmuyor.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="p-2.5">Tarih</th>
                  <th className="p-2.5">Dosya</th>
                  <th className="p-2.5">Başarılı</th>
                  <th className="p-2.5">Mükerrer / Atlanan / Hata</th>
                  <th className="p-2.5">Durum</th>
                  <th className="p-2.5 text-right">Geri Al</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((b) => (
                  <tr key={b.id}>
                    <td className="p-2.5">{formatDateTR(b.created_at)}</td>
                    <td className="p-2.5 font-semibold">{b.filename}</td>
                    <td className="p-2.5 text-emerald-700 font-bold">{b.imported_count}</td>
                    <td className="p-2.5">{b.duplicate_count} / {b.skipped_count} / {b.error_count}</td>
                    <td className="p-2.5">
                      <span className={`rounded-full px-2.5 py-0.5 font-semibold ${b.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {b.status === 'COMPLETED' ? 'Tamamlandı' : 'Geri Alındı'}
                      </span>
                    </td>
                    <td className="p-2.5 text-right">
                      {b.status === 'COMPLETED' && (
                        <button type="button" onClick={() => handleRollback(b.id)} className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold">
                          <RotateCcw className="h-3.5 w-3.5" /> Aktarımı Geri Al
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
