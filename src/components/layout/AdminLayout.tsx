import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { dataRepository } from '../../repositories';
import { EcoModal } from '../shared/EcoModal';
import { AdminHeader } from './AdminHeader';
import { AdminSidebar } from './AdminSidebar';

const IDLE_ACTIVITY_STORAGE_KEY = 'rapdig_last_activity_at';
export const IDLE_LOGOUT_REASON_KEY = 'rapdig_idle_logout_reason';

export const AdminLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [savingKeepPass, setSavingKeepPass] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, refreshUser } = useAuth();
  const { appSettings, activityLogs, refresh } = useAppData();

  const retentionCleanedRef = useRef(false);
  const retentionDays = appSettings?.login_history_retention_days ?? 0;

  // Auto-hapus riwayat rekam login dengan lokasi & foto yang melewati batas retensi hari (tanpa menghapus log aktivitas)
  useEffect(() => {
    if (!user || retentionDays <= 0 || retentionCleanedRef.current || activityLogs.length === 0) {
      return;
    }
    retentionCleanedRef.current = true;
    const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    const expiredSecurityLogs = activityLogs.filter(
      (l) =>
        Boolean(l.security_location || l.security_photo_data_url) &&
        new Date(l.created_at).getTime() < cutoffMs
    );
    if (expiredSecurityLogs.length === 0) return;
    (async () => {
      try {
        for (const log of expiredSecurityLogs) {
          await dataRepository.update('activity_logs', log.id, {
            security_location: null,
            security_photo_data_url: null,
          });
        }
        await refresh();
      } catch {
        // Ignore cleanup failure
      }
    })();
  }, [user, retentionDays, activityLogs, refresh]);

  const showForcePasswordModal =
    Boolean(user?.must_change_password) && location.pathname !== '/admin/akun-saya';

  const handleKeepResetPassword = async () => {
    if (!user) return;
    setSavingKeepPass(true);
    try {
      await dataRepository.update('users', user.id, { must_change_password: false });
      await refreshUser();
      await refresh();
      if (location.pathname !== '/admin') {
        navigate('/admin', { replace: true });
      }
    } finally {
      setSavingKeepPass(false);
    }
  };

  const handleGoChangePassword = () => {
    navigate('/admin/akun-saya?promptPassword=1');
  };

  const idleMinutes = appSettings?.idle_logout_minutes ?? 30;
  const lastActivityRef = useRef<number>(Date.now());
  const loggingOutRef = useRef(false);

  useEffect(() => {
    if (!user || idleMinutes <= 0) return;

    const now = Date.now();
    lastActivityRef.current = now;
    try {
      localStorage.setItem(IDLE_ACTIVITY_STORAGE_KEY, String(now));
    } catch {
      // Ignore
    }

    const markActive = () => {
      const ts = Date.now();
      if (ts - lastActivityRef.current < 5000) return;
      lastActivityRef.current = ts;
      try {
        localStorage.setItem(IDLE_ACTIVITY_STORAGE_KEY, String(ts));
      } catch {
        // Ignore
      }
    };

    const checkIdle = async () => {
      if (loggingOutRef.current) return;
      let lastTs = lastActivityRef.current;
      try {
        const stored = Number(localStorage.getItem(IDLE_ACTIVITY_STORAGE_KEY));
        if (Number.isFinite(stored) && stored > lastTs) {
          lastTs = stored;
        }
      } catch {
        // Ignore
      }
      if (Date.now() - lastTs >= idleMinutes * 60_000) {
        loggingOutRef.current = true;
        try {
          sessionStorage.setItem(IDLE_LOGOUT_REASON_KEY, String(idleMinutes));
        } catch {
          // Ignore
        }
        try {
          await dataRepository.logActivity(
            'AUTO_LOGOUT_IDLE',
            `Otomatis logout karena tidak ada aktivitas selama ${idleMinutes} menit.`
          );
        } catch {
          // Ignore
        }
        await logout();
        navigate('/login', { replace: true });
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click',
    ];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkIdle();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(() => {
      void checkIdle();
    }, 5000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, [user, idleMinutes, logout, navigate]);

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[#f6fbf6] via-[#f0f5f0] to-[#eaefea]">
      <div className="no-print flex">
        <AdminSidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      </div>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="no-print">
          <AdminHeader onToggleMobileMenu={() => setMobileOpen((v) => !v)} />
        </div>
        <main className="flex-1 px-3 sm:px-4 lg:p-6 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-w-7xl w-full mx-auto">
          <div key={location.pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Pop-up setelah login dengan password reset dari Super Admin */}
      <EcoModal
        open={showForcePasswordModal}
        onClose={() => {
          void handleKeepResetPassword();
        }}
        title="Ganti Password Baru?"
        subtitle="Anda login menggunakan password awal atau password reset dari Super Admin."
        icon={<KeyRound className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Demi keamanan akun, apakah Anda ingin mengganti password bawaan tersebut dengan password baru pilihan Anda di menu <strong>Akun Saya</strong>?
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={savingKeepPass}
              onClick={handleKeepResetPassword}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold disabled:opacity-60"
            >
              {savingKeepPass ? 'Memproses...' : 'Tetap Gunakan'}
            </button>
            <button
              type="button"
              onClick={handleGoChangePassword}
              className="px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold shadow-xs"
            >
              Ganti Password
            </button>
          </div>
        </div>
      </EcoModal>
    </div>
  );
};
