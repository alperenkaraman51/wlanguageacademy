import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CreditCard,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  School,
  Settings,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AddStudentModal } from './AddStudentModal';

const SIDEBAR_ITEMS = [
  { to: '/admin', label: 'Genel Bakış', icon: LayoutDashboard, end: true },
  { to: '/admin/students', label: 'Öğrenciler', icon: GraduationCap },
  { to: '/admin/parents', label: 'Veliler', icon: Users },
  { to: '/admin/applications', label: 'Ön Kayıt Başvuruları', icon: UserCheck },
  { to: '/admin/programs', label: 'Eğitim Programları', icon: BookOpen },
  { to: '/admin/classes', label: 'Sınıflar ve Gruplar', icon: School },
  { to: '/admin/finance', label: 'Ödemeler', icon: CreditCard },
  { to: '/admin/attendance', label: 'Devam Takibi', icon: CalendarCheck },
  { to: '/admin/progress', label: 'Eğitim Raporları', icon: TrendingUp },
  { to: '/admin/announcements', label: 'Duyurular', icon: Bell },
  { to: '/admin/reports', label: 'Raporlama', icon: BarChart3 },
  { to: '/admin/settings', label: 'Ayarlar', icon: Settings }
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Masaüstü Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white z-30">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <img src="/portal/logo-pro.png" alt="W Language Academy" className="h-10 w-auto" />
          <div className="min-w-0">
            <span className="block truncate font-head text-sm font-bold text-slate-900">W Language Academy</span>
            <span className="block text-[11px] font-semibold text-brand-600">Yönetim Paneli</span>
          </div>
        </div>

        <div className="px-3 pt-3">
          <button type="button" onClick={() => setAddOpen(true)} className="btn-primary w-full py-2.5 text-xs">
            <UserPlus className="h-4 w-4" /> + Öğrenci Ekle
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          <NavLink
            to="/admin/import"
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-accent-50 text-accent-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'
              }`
            }
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Excel'den Öğrenci Aktar</span>
          </NavLink>
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="rounded-xl bg-slate-50 px-3 py-2 mb-2">
            <div className="truncate text-xs font-bold text-slate-800">{user?.full_name}</div>
            <div className="truncate text-[11px] text-slate-500">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
          >
            <LogOut className="h-3.5 w-3.5" /> Oturumu Kapat
          </button>
        </div>
      </aside>

      {/* Mobil Çekmece Menü */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <img src="/portal/logo-pro.png" alt="Logo" className="h-9 w-auto" />
                <span className="font-head text-sm font-bold text-slate-900">Yönetim Paneli</span>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setAddOpen(true);
                }}
                className="btn-primary w-full text-xs"
              >
                <UserPlus className="h-4 w-4" /> + Öğrenci Ekle
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                        isActive ? 'bg-brand-50 text-brand-700 font-semibold' : 'text-slate-600'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              <NavLink
                to="/admin/import"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-700 bg-emerald-50/50"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Excel'den Öğrenci Aktar</span>
              </NavLink>
            </nav>
            <div className="border-t border-slate-100 p-3">
              <button type="button" onClick={handleLogout} className="btn-secondary w-full text-xs">
                <LogOut className="h-4 w-4" /> Çıkış Yap
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Ana İçerik Alanı */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur px-4 py-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-700"
              aria-label="Menü"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-head text-sm sm:text-base font-bold text-slate-800 truncate">
              W Language Academy · Kurum Yönetim Sistemi
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/admin/import" className="btn-secondary hidden sm:inline-flex py-2 px-3 text-xs">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel'den Aktar
            </Link>
            <button type="button" onClick={() => setAddOpen(true)} className="btn-accent py-2 px-3.5 text-xs">
              <UserPlus className="h-4 w-4" /> Öğrenci Ekle
            </button>
            <a href="/" target="_blank" rel="noreferrer" className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-600 ml-1">
              <FileText className="h-3.5 w-3.5" /> Site
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      <AddStudentModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(id) => {
          setAddOpen(false);
          navigate(`/admin/students/${id}`);
        }}
      />
    </div>
  );
}
