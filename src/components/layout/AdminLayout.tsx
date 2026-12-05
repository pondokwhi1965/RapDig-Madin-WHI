import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { dataRepository } from '../../repositories';
import { AdminHeader } from './AdminHeader';
import { AdminSidebar } from './AdminSidebar';

const IDLE_ACTIVITY_STORAGE_KEY = 'rapdig_last_activity_at';
export const IDLE_LOGOUT_REASON_KEY = 'rapdig_idle_logout_reason';

export const AdminLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { appSettings } = useAppData();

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
    </div>
  );
};
