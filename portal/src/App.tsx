import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { PortalHomePage } from './pages/PortalHomePage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminApplicationsPage } from './pages/admin/AdminApplicationsPage';
import { AdminExcelImportPage } from './pages/admin/AdminExcelImportPage';
import { AdminFinancePage } from './pages/admin/AdminFinancePage';
import {
  AdminAnnouncementsPage,
  AdminAttendancePage,
  AdminProgressPage
} from './pages/admin/AdminOperationsPages';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminParentsPage } from './pages/admin/AdminParentsPage';
import { AdminClassesPage, AdminProgramsPage } from './pages/admin/AdminProgramsClassesPage';
import { AdminReportsPage, AdminSettingsPage } from './pages/admin/AdminReportsSettingsPages';
import { AdminStudentDetailPage } from './pages/admin/AdminStudentDetailPage';
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage';
import { ParentPortalPage } from './pages/parent/ParentPortalPage';

function RequireRole({ role, children }: { role: 'ADMIN' | 'PARENT'; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        W Language Academy Portal yükleniyor...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== role) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/parent'} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename="/portal">
        <Routes>
          <Route path="/" element={<PortalHomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* ADMIN PANELİ (/portal/admin/*) */}
          <Route
            path="/admin/*"
            element={
              <RequireRole role="ADMIN">
                <AdminLayout>
                  <Routes>
                    <Route index element={<AdminOverviewPage />} />
                    <Route path="students" element={<AdminStudentsPage />} />
                    <Route path="students/:id" element={<AdminStudentDetailPage />} />
                    <Route path="import" element={<AdminExcelImportPage />} />
                    <Route path="parents" element={<AdminParentsPage />} />
                    <Route path="applications" element={<AdminApplicationsPage />} />
                    <Route path="programs" element={<AdminProgramsPage />} />
                    <Route path="classes" element={<AdminClassesPage />} />
                    <Route path="finance" element={<AdminFinancePage />} />
                    <Route path="attendance" element={<AdminAttendancePage />} />
                    <Route path="progress" element={<AdminProgressPage />} />
                    <Route path="announcements" element={<AdminAnnouncementsPage />} />
                    <Route path="reports" element={<AdminReportsPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                    <Route path="*" element={<Navigate to="/admin" replace />} />
                  </Routes>
                </AdminLayout>
              </RequireRole>
            }
          />

          {/* VELİ PORTALI (/portal/parent) */}
          <Route
            path="/parent/*"
            element={
              <RequireRole role="PARENT">
                <ParentPortalPage />
              </RequireRole>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
