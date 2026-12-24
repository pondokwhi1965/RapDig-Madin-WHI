import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate, type NavLinkProps } from 'react-router-dom';
import {
  Activity,
  Award,
  BookOpenCheck,
  Building2,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  DatabaseBackup,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  Palette,
  Printer,
  Settings,
  Settings2,
  ShieldCheck,
  User as UserIcon,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { isUnitApproverRole } from '../../utils/roleHelper';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext';

const GuardedNavLink: React.FC<NavLinkProps> = ({ to, onClick, ...rest }) => {
  const { isDirty, confirmIfDirty } = useUnsavedChanges();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <NavLink
      to={to}
      onClick={async (e) => {
        const targetPath = typeof to === 'string' ? to : to.pathname ?? '';
        if (isDirty && targetPath && targetPath !== location.pathname) {
          e.preventDefault();
          const ok = await confirmIfDirty();
          if (!ok) return;
          onClick?.(e);
          navigate(to);
          return;
        }
        onClick?.(e);
      }}
      {...rest}
    />
  );
};

interface AdminSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { user, role, canAccessClass } = useAuth();
  const { classes, appSettings, approvalRequests } = useAppData();
  const pendingApprovalCount = approvalRequests.filter((r) => {
    if (r.status !== 'PENDING') return false;
    if (
      r.request_type === 'ROLE_CHANGE_REQUEST' ||
      r.request_type === 'SUSPICIOUS_ACTIVITY_REPORT' ||
      r.request_type === 'PASSWORD_RESET_REQUEST'
    ) {
      return role === 'SUPER_ADMIN';
    }
    if (!canAccessClass(r.class_id)) return false;
    if (role === 'ADMIN_CLASS' && r.requested_by_user_id !== user?.id) return false;
    return true;
  }).length;
  const location = useLocation();
  const [masterMenuOpen, setMasterMenuOpen] = useState(true);
  const [openMenus, setOpenMenus] = useState<{
    ujian: boolean;
    target: boolean;
    catatan: boolean;
    kenaikan: boolean;
  }>(() => ({
    ujian: location.pathname.includes('/admin/input-nilai') || !location.pathname.includes('/admin/input-'),
    target: location.pathname.includes('/admin/input-target'),
    catatan: location.pathname.includes('/admin/input-catatan'),
    kenaikan: location.pathname.includes('/admin/input-kenaikan'),
  }));

  const toggleMenu = (key: keyof typeof openMenus) => {
    setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isSuperAdmin = role === 'SUPER_ADMIN';
  const canManageUnitMaster = isUnitApproverRole(role);
  const activeClasses = [...classes]
    .filter((c) => c.is_active && canAccessClass(c.id))
    .sort((a, b) => a.sort_order - b.sort_order);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all duration-200 ${
      isActive
        ? 'bg-gradient-to-r from-[#116430] to-[#1f8a42] text-white font-semibold shadow-sm shadow-[#05200e]/35 translate-x-0.5 border border-[#84d325]/40'
        : 'text-emerald-100/85 hover:bg-white/10 hover:text-white hover:translate-x-0.5'
    }`;

  const subLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 pl-9 pr-3 py-1.5 rounded-xl text-xs transition-all duration-200 ${
      isActive
        ? 'bg-[#84d325]/20 text-[#c8ffcb] font-semibold border border-[#84d325]/35'
        : 'text-emerald-100/75 hover:bg-white/10 hover:text-white hover:translate-x-0.5'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#09351a] via-[#0d4723] to-[#146632] text-white w-[260px] select-none border-r border-emerald-900/40 shadow-xl">
      <div className="px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-4 border-b border-white/10 bg-[#062411]/45 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/favicon.svg"
            alt="Logo RapDig WHI"
            className="w-9 h-9 rounded-xl object-contain shrink-0 drop-shadow-xs"
          />
          <div className="min-w-0 leading-tight">
            <p className="font-extrabold text-lg tracking-tight truncate">
              {appSettings?.app_name || 'Rapor Digital'}
            </p>
            <p className="text-xs font-semibold text-[#c8ffcb] tracking-wide truncate">
              MyWHI
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1 rounded text-emerald-200 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-1.5">
        <GuardedNavLink to="/admin" end className={linkClass} onClick={onCloseMobile}>
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span>Dashboard</span>
        </GuardedNavLink>

        {/* Master Data */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setMasterMenuOpen((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300/90 hover:text-white"
          >
            <span>Master Data</span>
            {masterMenuOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {masterMenuOpen && (
            <div className="mt-1 space-y-0.5 animate-scale-in">
              {canManageUnitMaster && (
                <>
                  <GuardedNavLink to="/admin/master/lembaga" className={linkClass} onClick={onCloseMobile}>
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>Identitas Lembaga</span>
                  </GuardedNavLink>
                  <GuardedNavLink to="/admin/master/periode" className={linkClass} onClick={onCloseMobile}>
                    <CalendarRange className="w-4 h-4 shrink-0" />
                    <span>Semester &amp; Tahun</span>
                  </GuardedNavLink>
                </>
              )}
              <GuardedNavLink to="/admin/master/kelas" className={linkClass} onClick={onCloseMobile}>
                <UsersRound className="w-4 h-4 shrink-0" />
                <span>Kelas &amp; Rombel</span>
              </GuardedNavLink>
              <GuardedNavLink to="/admin/master/mapel" className={linkClass} onClick={onCloseMobile}>
                <BookOpenCheck className="w-4 h-4 shrink-0" />
                <span>Mapel &amp; Pengampu</span>
              </GuardedNavLink>
              <GuardedNavLink to="/admin/master/santri" className={linkClass} onClick={onCloseMobile}>
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>Data Santri</span>
              </GuardedNavLink>
            </div>
          )}
        </div>

        {/* Akademik & Penilaian */}
        <div className="pt-2 space-y-0.5">
          <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300/90">
            Akademik &amp; Penilaian
          </p>
          <GuardedNavLink to="/admin/akademik/kartu-ujian" className={linkClass} onClick={onCloseMobile}>
            <CreditCard className="w-4 h-4 shrink-0" />
            <span>Pengambilan Kartu</span>
          </GuardedNavLink>
          <GuardedNavLink to="/admin/akademik/ujian" className={linkClass} onClick={onCloseMobile}>
            <Settings2 className="w-4 h-4 shrink-0" />
            <span>Pengaturan Ujian</span>
          </GuardedNavLink>

          {(
            [
              {
                key: 'ujian' as const,
                label: 'Input Nilai Ujian',
                basePath: '/admin/input-nilai',
                icon: FileSpreadsheet,
              },
              {
                key: 'target' as const,
                label: 'Input Aspek Target',
                basePath: '/admin/input-target',
                icon: ClipboardList,
              },
              {
                key: 'catatan' as const,
                label: 'Input Catatan',
                basePath: '/admin/input-catatan',
                icon: MessageSquareText,
              },
              {
                key: 'kenaikan' as const,
                label: 'Input Kenaikan & Kelulusan',
                basePath: '/admin/input-kenaikan',
                icon: Award,
              },
            ] as const
          ).map((section) => {
            const Icon = section.icon;
            const isOpen = openMenus[section.key];
            return (
              <div key={section.key}>
                <button
                  type="button"
                  onClick={() => toggleMenu(section.key)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm text-emerald-100/90 hover:bg-emerald-800/60 hover:text-white transition-all duration-200"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate text-left">{section.label}</span>
                  </span>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 shrink-0 transition-transform duration-200" />
                  ) : (
                    <ChevronRight className="w-4 h-4 shrink-0 transition-transform duration-200" />
                  )}
                </button>

                {isOpen && (
                  <div className="mt-0.5 space-y-0.5 animate-scale-in">
                    {activeClasses.length === 0 ? (
                      <p className="pl-9 pr-3 py-1.5 text-xs text-emerald-300/70 italic">
                        Belum ada kelas aktif
                      </p>
                    ) : (
                      activeClasses.map((cls) => (
                        <GuardedNavLink
                          key={`${section.key}-${cls.id}`}
                          to={`${section.basePath}/${cls.id}`}
                          className={subLinkClass}
                          onClick={onCloseMobile}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                          <span className="truncate">{cls.name}</span>
                        </GuardedNavLink>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Pengolahan & Rilis */}
        <div className="pt-2">
          <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300/90">
            Pengolahan & Publikasi
          </p>
          <GuardedNavLink to="/admin/pengolahan/persetujuan" className={linkClass} onClick={onCloseMobile}>
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span className="flex-1 truncate">Pengajuan &amp; Persetujuan</span>
            {pendingApprovalCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-900">
                {pendingApprovalCount}
              </span>
            )}
          </GuardedNavLink>
          <GuardedNavLink to="/admin/pengolahan/rekap" className={linkClass} onClick={onCloseMobile}>
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Rekap & Progres</span>
          </GuardedNavLink>
          {isUnitApproverRole(role) && (
            <GuardedNavLink to="/admin/pengolahan/review-remidi" className={linkClass} onClick={onCloseMobile}>
              <ListChecks className="w-4 h-4 shrink-0" />
              <span>Review dan Remidi Nilai</span>
            </GuardedNavLink>
          )}
          <GuardedNavLink to="/admin/pengolahan/validasi" className={linkClass} onClick={onCloseMobile}>
            <ClipboardCheck className="w-4 h-4 shrink-0" />
            <span>Validasi Rapor</span>
          </GuardedNavLink>
          <GuardedNavLink to="/admin/rilis-cetak" className={linkClass} onClick={onCloseMobile}>
            <Printer className="w-4 h-4 shrink-0" />
            <span>Rilis, WA & Cetak</span>
          </GuardedNavLink>
        </div>

        {/* Pengaturan (Super Admin only) */}
        {isSuperAdmin && (
          <div className="pt-2">
            <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300/90">
              Pengaturan Sistem
            </p>
            <GuardedNavLink to="/admin/pengaturan/layout" className={linkClass} onClick={onCloseMobile}>
              <Palette className="w-4 h-4 shrink-0" />
              <span>Layout & QR Signer</span>
            </GuardedNavLink>
            <GuardedNavLink to="/admin/pengaturan/pengguna" className={linkClass} onClick={onCloseMobile}>
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Manajemen Pengguna</span>
            </GuardedNavLink>
            <GuardedNavLink to="/admin/pengaturan/log" className={linkClass} onClick={onCloseMobile}>
              <Activity className="w-4 h-4 shrink-0" />
              <span>Log Aktivitas</span>
            </GuardedNavLink>
            <GuardedNavLink to="/admin/pengaturan/backup" className={linkClass} onClick={onCloseMobile}>
              <DatabaseBackup className="w-4 h-4 shrink-0" />
              <span>Backup & Restore</span>
            </GuardedNavLink>
            <GuardedNavLink to="/admin/pengaturan/aplikasi" className={linkClass} onClick={onCloseMobile}>
              <Settings className="w-4 h-4 shrink-0" />
              <span>Pengaturan Aplikasi</span>
            </GuardedNavLink>
          </div>
        )}

        {/* Akun Saya (paling bawah untuk semua pengguna) */}
        <div className="pt-2 border-t border-white/10 mt-2">
          <GuardedNavLink to="/admin/akun-saya" className={linkClass} onClick={onCloseMobile}>
            <UserIcon className="w-4 h-4 shrink-0" />
            <span>Akun Saya</span>
          </GuardedNavLink>
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block shrink-0 lg:sticky lg:top-0 lg:h-screen">{sidebarContent}</aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex animate-fade-up">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 flex">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
