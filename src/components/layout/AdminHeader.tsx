import React from 'react';
import { ExternalLink, LogOut, Menu, CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext';
import { ROLE_LABELS } from '../../utils/roleHelper';
import { ConnectivityStatusBadge } from './ConnectivityStatusBadge';

interface AdminHeaderProps {
  onToggleMobileMenu: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({ onToggleMobileMenu }) => {
  const { user, role, logout } = useAuth();
  const { activePeriod } = useAppData();
  const { confirmIfDirty } = useUnsavedChanges();

  const initials = (user?.full_name ?? 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();

  return (
    <header className="eco-glass border-b border-[#d5e8d8] px-3 sm:px-4 lg:px-6 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 rounded-xl text-[#3f493f] hover:bg-whi-soft hover:text-whi-dark transition-colors shrink-0"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-[#e8f4e8] to-[#f0f5f0] text-whi-dark px-2.5 sm:px-3.5 py-1.5 rounded-full border border-[#d5e8d8] text-[11px] sm:text-sm font-semibold shadow-2xs min-w-0 max-w-[195px] sm:max-w-none">
          <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-whi-primary shrink-0" />
          <span className="truncate">
            {activePeriod
              ? `TP ${activePeriod.academic_year} - Semester ${activePeriod.semester}`
              : 'Belum ada periode'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#1b7e3c]/40 bg-white hover:bg-[#e8f4e8] text-whi-primary text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Portal Wali Santri</span>
        </a>

        <div className="hidden md:flex items-center gap-2.5 pl-2.5 border-l border-[#d5e8d8]">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-bold flex items-center justify-center shadow-xs ring-2 ring-[#a6f94b]/40">
            {initials}
          </div>
          <div className="text-left">
            <p className="text-xs font-bold text-[#171d1a] leading-tight">{user?.full_name}</p>
            <p className="text-[11px] text-whi-primary font-semibold">
              {role ? ROLE_LABELS[role] : 'Admin'}
            </p>
          </div>
        </div>

        <ConnectivityStatusBadge />

        <button
          type="button"
          onClick={async () => {
            if (await confirmIfDirty()) {
              await logout();
            }
          }}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#ffdad6]/70 hover:bg-[#ffdad6] text-[#93000a] border border-[#ba1a1a]/20 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 shrink-0"
          title="Logout"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
