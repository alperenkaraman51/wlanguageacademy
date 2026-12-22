import { AlertCircle, CheckCircle2, KeyRound, Lock, LogIn } from 'lucide-react';
import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPass2, setNewPass2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState(false);

  if (user && !inviteToken) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/parent'} replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(email.trim(), password);
      navigate(u.role === 'ADMIN' ? '/admin' : '/parent', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Giriş yapılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPass.length < 8) {
      setError('Yeni parolanız en az 8 karakter olmalıdır.');
      return;
    }
    if (newPass !== newPass2) {
      setError('Girilen parolalar birbiriyle eşleşmiyor.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/auth/accept-invite', {
        method: 'POST',
        json: { token: inviteToken, password: newPass }
      });
      setInviteSuccess(true);
    } catch (err: any) {
      setError(err?.message || 'Davet bağlantısı doğrulanamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-accent-50/40 flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="text-center mb-6">
          <a href="/" className="inline-block">
            <img src="/portal/logo-pro.png" alt="W Language Academy" className="mx-auto h-16 w-auto" />
          </a>
          <h1 className="mt-3 font-head text-2xl font-bold text-slate-900">
            {inviteToken ? 'Veli Hesabı Parola Belirleme' : 'W Language Academy Portal Girişi'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {inviteToken
              ? 'Veli portalı hesabınız için güvenli bir parola belirleyin.'
              : 'Veli veya Kurum Yönetici hesabınızla giriş yapın.'}
          </p>
        </div>

        <div className="card p-6 sm:p-8 shadow-md">
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {inviteToken ? (
            inviteSuccess ? (
              <div className="text-center py-4">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h2 className="mt-3 font-head text-lg font-bold text-slate-900">Parolanız Oluşturuldu!</h2>
                <p className="mt-1 text-sm text-slate-600">Artık e-posta adresiniz ve yeni parolanızla veli portalına giriş yapabilirsiniz.</p>
                <Link to="/login" className="btn-primary mt-5 w-full">
                  Giriş Ekranına Geç
                </Link>
              </div>
            ) : (
              <form onSubmit={handleAcceptInvite} className="space-y-4">
                <div>
                  <label className="label" htmlFor="np1">Yeni Parolanız (En az 8 karakter)</label>
                  <input
                    id="np1"
                    type="password"
                    required
                    minLength={8}
                    className="input"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="np2">Yeni Parola (Tekrar)</label>
                  <input
                    id="np2"
                    type="password"
                    required
                    minLength={8}
                    className="input"
                    value={newPass2}
                    onChange={(e) => setNewPass2(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <button type="submit" disabled={busy} className="btn-primary w-full py-3">
                  <KeyRound className="h-4 w-4" />
                  {busy ? 'Kaydediliyor…' : 'Parolamı Kaydet ve Aktifleştir'}
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label" htmlFor="login-email">E-posta Adresi</label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="username"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@eposta.com"
                />
              </div>
              <div>
                <label className="label" htmlFor="login-password">Parola</label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full py-3">
                <LogIn className="h-4 w-4" />
                {busy ? 'Giriş Yapılıyor…' : 'Giriş Yap'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <Link to="/register" className="font-semibold text-brand-600 hover:underline">
              Yeni Öğrenci Online Başvuru →
            </Link>
            <a href="/" className="hover:text-slate-800">
              wlanguageacademy.com Ana Sayfa
            </a>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
          <Lock className="h-3.5 w-3.5" /> 6698 Sayılı KVKK Uyumlu Güvenli Oturum Altyapısı
        </p>
      </div>
    </div>
  );
}
