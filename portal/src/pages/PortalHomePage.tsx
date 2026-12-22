import { ArrowRight, FileCheck2, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function PortalHomePage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
          <p className="mt-3 text-sm text-slate-500">W Language Academy Portal yükleniyor…</p>
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/parent'} replace />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 via-white to-slate-50 flex flex-col">
      <header className="border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="/" className="flex items-center gap-3">
            <img src="/portal/logo-pro.png" alt="W Language Academy" className="h-12 w-auto" />
            <div>
              <span className="block font-head text-base font-bold text-slate-900">W Language Academy</span>
              <span className="block text-xs text-brand-600 font-medium">Eğitim & Öğrenci Yönetim Portalı</span>
            </div>
          </a>
          <a href="/" className="text-sm font-medium text-slate-600 hover:text-brand-600">
            ← Kurumsal Web Sitesi
          </a>
        </div>
      </header>

      <main className="mx-auto flex-1 max-w-5xl px-4 py-12 sm:px-6 sm:py-20">
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3.5 py-1 text-xs font-semibold text-brand-700">
            <ShieldCheck className="h-4 w-4" /> Bursa Nilüfer Kampüsü · Güvenli Kurum Portalı
          </span>
          <h1 className="mt-4 font-head text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Öğrenci, Veli ve Eğitim Yönetim Sistemi
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Veli hesabınızla öğrencinizin eğitim gelişimini, yoklama durumunu, ödeme planını ve sözleşmelerini takip edebilir veya yeni dönem online kayıt başvurusu oluşturabilirsiniz.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="card flex flex-col justify-between border-brand-200/80 p-7 hover:shadow-md transition">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-600">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="mt-5 font-head text-xl font-bold text-slate-900">Veli & Yönetici Girişi</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Kayıtlı velilerimiz çocuklarının devam, gelişim raporu, taksit/tahsilat geçmişi ve belgelerine erişebilir. Kurum yöneticileri tüm operasyonları yönetebilir.
              </p>
            </div>
            <Link to="/login" className="btn-primary mt-6 w-full py-3">
              Portala Giriş Yap <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="card flex flex-col justify-between border-accent-100 p-7 hover:shadow-md transition">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-50 text-accent-600">
                <UserPlus className="h-6 w-6" />
              </div>
              <h2 className="mt-5 font-head text-xl font-bold text-slate-900">Online Yeni Öğrenci Kaydı</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                İngilizce (Young Learners, Teen & Exam, Cambridge, IELTS) ve Fransızca (Genel, YDS, DELF-DALF) programlarımız için 4 adımda online ön kayıt başvurusu oluşturun.
              </p>
            </div>
            <Link to="/register" className="btn-accent mt-6 w-full py-3">
              Online Başvuru Oluştur <FileCheck2 className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
