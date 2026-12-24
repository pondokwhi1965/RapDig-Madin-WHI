import React, { Component, Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppDataProvider } from './context/AppDataContext';
import { UnsavedChangesProvider } from './context/UnsavedChangesContext';
import { isUnitApproverRole } from './utils/roleHelper';
import { AdminLayout } from './components/layout/AdminLayout';
import { EcoDialogHost } from './components/shared/EcoDialog';
import { PublicPortalPage } from './pages/public/PublicPortalPage';

const QrVerificationPage = lazy(() =>
  import('./pages/public/QrVerificationPage').then((m) => ({ default: m.QrVerificationPage }))
);
const AdminLoginPage = lazy(() =>
  import('./pages/public/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const InstitutionMasterPage = lazy(() =>
  import('./pages/admin/master/InstitutionMasterPage').then((m) => ({
    default: m.InstitutionMasterPage,
  }))
);
const AcademicPeriodPage = lazy(() =>
  import('./pages/admin/master/AcademicPeriodPage').then((m) => ({
    default: m.AcademicPeriodPage,
  }))
);
const StudentMasterPage = lazy(() =>
  import('./pages/admin/master/StudentMasterPage').then((m) => ({
    default: m.StudentMasterPage,
  }))
);
const ClassMasterPage = lazy(() =>
  import('./pages/admin/master/ClassMasterPage').then((m) => ({ default: m.ClassMasterPage }))
);
const SubjectMasterPage = lazy(() =>
  import('./pages/admin/master/SubjectMasterPage').then((m) => ({
    default: m.SubjectMasterPage,
  }))
);
const UserManagementPage = lazy(() =>
  import('./pages/admin/UserManagementPage').then((m) => ({ default: m.UserManagementPage }))
);
const MyAccountPage = lazy(() =>
  import('./pages/admin/MyAccountPage').then((m) => ({ default: m.MyAccountPage }))
);
const ExamConfigPage = lazy(() =>
  import('./pages/admin/akademik/ExamConfigPage').then((m) => ({ default: m.ExamConfigPage }))
);
const ExamCardPage = lazy(() =>
  import('./pages/admin/akademik/ExamCardPage').then((m) => ({ default: m.ExamCardPage }))
);
const ClassGradeInputPage = lazy(() =>
  import('./pages/admin/ClassGradeInputPage').then((m) => ({ default: m.ClassGradeInputPage }))
);
const GradeRecapPage = lazy(() =>
  import('./pages/admin/pengolahan/GradeRecapPage').then((m) => ({ default: m.GradeRecapPage }))
);
const GradeReviewRemidiPage = lazy(() =>
  import('./pages/admin/pengolahan/GradeReviewRemidiPage').then((m) => ({
    default: m.GradeReviewRemidiPage,
  }))
);
const ReportValidationPage = lazy(() =>
  import('./pages/admin/pengolahan/ReportValidationPage').then((m) => ({
    default: m.ReportValidationPage,
  }))
);
const LayoutSettingPage = lazy(() =>
  import('./pages/admin/pengaturan/LayoutSettingPage').then((m) => ({
    default: m.LayoutSettingPage,
  }))
);
const ReleasePrintWaPage = lazy(() =>
  import('./pages/admin/ReleasePrintWaPage').then((m) => ({ default: m.ReleasePrintWaPage }))
);
const BackupRestorePage = lazy(() =>
  import('./pages/admin/pengaturan/BackupRestorePage').then((m) => ({
    default: m.BackupRestorePage,
  }))
);
const ApprovalRequestsPage = lazy(() =>
  import('./pages/admin/pengolahan/ApprovalRequestsPage').then((m) => ({
    default: m.ApprovalRequestsPage,
  }))
);
const ActivityLogPage = lazy(() =>
  import('./pages/admin/pengaturan/ActivityLogPage').then((m) => ({
    default: m.ActivityLogPage,
  }))
);
const AppSettingsPage = lazy(() =>
  import('./pages/admin/pengaturan/AppSettingsPage').then((m) => ({
    default: m.AppSettingsPage,
  }))
);

const PageLoader: React.FC = () => (
  <div className="min-h-[40vh] flex items-center justify-center text-whi-dark text-sm font-medium">
    Memuat halaman Rapdig...
  </div>
);

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    const msg = error?.message ?? '';
    const isChunkError =
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('Loading chunk') ||
      error.name === 'ChunkLoadError';
    if (isChunkError) {
      try {
        const key = 'rapdig_chunk_reload_at';
        const last = Number(sessionStorage.getItem(key) || '0');
        if (Date.now() - last > 10_000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f6fbf6] p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center shadow-sm space-y-3">
            <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
            <h2 className="text-base font-bold text-slate-900">Terjadi Kendala Memuat Halaman</h2>
            <p className="text-xs text-slate-600 break-words">{this.state.error.message}</p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold"
              >
                Muat Ulang Halaman
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AccessDeniedBox: React.FC<{ message: string }> = ({ message }) => (
  <div className="max-w-lg mx-auto mt-10 bg-white rounded-2xl border border-rose-200 p-6 text-center shadow-xs">
    <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-2" />
    <h2 className="text-lg font-bold text-slate-900">Akses Ditolak</h2>
    <p className="text-sm text-slate-600 mt-1">{message}</p>
  </div>
);

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-whi-bg text-whi-dark text-sm font-medium">
        Memuat sesi Rapdig...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RequireSuperAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role } = useAuth();
  if (role !== 'SUPER_ADMIN') {
    return (
      <AccessDeniedBox message="Halaman ini hanya dapat diakses oleh Super Admin Madin." />
    );
  }
  return <>{children}</>;
};

const RequireUnitApprover: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role } = useAuth();
  if (!isUnitApproverRole(role)) {
    return (
      <AccessDeniedBox message="Halaman ini hanya dapat diakses oleh Super Admin / Admin Unit." />
    );
  }
  return <>{children}</>;
};

const RequireClassAccess: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { classId } = useParams<{ classId: string }>();
  const { canAccessClass } = useAuth();
  if (classId && !canAccessClass(classId)) {
    return (
      <AccessDeniedBox message="Anda tidak memiliki hak akses untuk mengelola kelas ini." />
    );
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppDataProvider>
        <UnsavedChangesProvider>
          <BrowserRouter>
          <AppErrorBoundary>
            <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Rute Publik */}
              <Route path="/" element={<PublicPortalPage />} />
              <Route path="/ttd/:slug" element={<QrVerificationPage />} />
              <Route path="/login" element={<AdminLoginPage />} />

              {/* Rute Admin Terproteksi */}
              <Route
                path="/admin"
                element={
                  <RequireAuth>
                    <AdminLayout />
                  </RequireAuth>
                }
              >
                <Route index element={<AdminDashboardPage />} />

                {/* Master Data */}
                <Route
                  path="master/lembaga"
                  element={
                    <RequireUnitApprover>
                      <InstitutionMasterPage />
                    </RequireUnitApprover>
                  }
                />
                <Route
                  path="master/periode"
                  element={
                    <RequireUnitApprover>
                      <AcademicPeriodPage />
                    </RequireUnitApprover>
                  }
                />
                <Route path="master/santri" element={<StudentMasterPage />} />
                <Route path="master/kelas" element={<ClassMasterPage />} />
                <Route path="master/mapel" element={<SubjectMasterPage />} />

                {/* Akademik & Input Nilai */}
                <Route path="akademik/kartu-ujian" element={<ExamCardPage />} />
                <Route path="akademik/ujian" element={<ExamConfigPage />} />
                <Route
                  path="input-nilai/:classId"
                  element={
                    <RequireClassAccess>
                      <ClassGradeInputPage mode="grades" />
                    </RequireClassAccess>
                  }
                />
                <Route
                  path="input-target/:classId"
                  element={
                    <RequireClassAccess>
                      <ClassGradeInputPage mode="targets" />
                    </RequireClassAccess>
                  }
                />
                <Route
                  path="input-catatan/:classId"
                  element={
                    <RequireClassAccess>
                      <ClassGradeInputPage mode="homeroom" />
                    </RequireClassAccess>
                  }
                />
                <Route
                  path="input-kenaikan/:classId"
                  element={
                    <RequireClassAccess>
                      <ClassGradeInputPage mode="decision" />
                    </RequireClassAccess>
                  }
                />

                {/* Pengolahan & Rilis */}
                <Route path="pengolahan/persetujuan" element={<ApprovalRequestsPage />} />
                <Route
                  path="pengolahan/review-remidi"
                  element={
                    <RequireUnitApprover>
                      <GradeReviewRemidiPage />
                    </RequireUnitApprover>
                  }
                />
                <Route path="pengolahan/rekap" element={<GradeRecapPage />} />
                <Route path="pengolahan/validasi" element={<ReportValidationPage />} />
                <Route path="rilis-cetak" element={<ReleasePrintWaPage />} />

                {/* Pengaturan Sistem (Super Admin) */}
                <Route
                  path="pengaturan/layout"
                  element={
                    <RequireSuperAdmin>
                      <LayoutSettingPage />
                    </RequireSuperAdmin>
                  }
                />
                <Route
                  path="pengaturan/pengguna"
                  element={
                    <RequireSuperAdmin>
                      <UserManagementPage />
                    </RequireSuperAdmin>
                  }
                />
                <Route
                  path="pengaturan/log"
                  element={
                    <RequireSuperAdmin>
                      <ActivityLogPage />
                    </RequireSuperAdmin>
                  }
                />
                <Route
                  path="pengaturan/backup"
                  element={
                    <RequireSuperAdmin>
                      <BackupRestorePage />
                    </RequireSuperAdmin>
                  }
                />
                <Route
                  path="pengaturan/aplikasi"
                  element={
                    <RequireSuperAdmin>
                      <AppSettingsPage />
                    </RequireSuperAdmin>
                  }
                />
                <Route path="akun-saya" element={<MyAccountPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          </AppErrorBoundary>
          <EcoDialogHost />
        </BrowserRouter>
        </UnsavedChangesProvider>
      </AppDataProvider>
    </AuthProvider>
  );
};

export default App;
