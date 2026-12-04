import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Clock, Lock } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import {
  formatCutOffCountdown,
  getCutOffRemainingMs,
  isCutOffLocked,
} from '../../utils/cutoffHelper';
import { AdminHeader } from './AdminHeader';
import { AdminSidebar } from './AdminSidebar';

export const AdminLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { appSettings } = useAppData();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!appSettings?.cutoff_deadline_at || appSettings?.cutoff_locked) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [appSettings?.cutoff_deadline_at, appSettings?.cutoff_locked]);

  const cutOffLocked = isCutOffLocked(appSettings, nowMs);
  const cutOffRemainingMs = getCutOffRemainingMs(appSettings, nowMs);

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
          {(cutOffRemainingMs !== null || cutOffLocked) && (
            <div className="no-print mb-4">
              {cutOffLocked ? (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm flex items-center gap-2.5 shadow-2xs">
                  <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    <strong>CutOff Aktif:</strong> Input &amp; perubahan nilai rapor dikunci. Data identitas santri tetap dapat diperbarui.
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span className="font-semibold">
                      Hitung Mundur CutOff Nilai: segera selesaikan pengisian nilai sebelum terkunci otomatis.
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 font-mono text-xs font-extrabold text-amber-950">
                    {formatCutOffCountdown(cutOffRemainingMs!)}
                  </span>
                </div>
              )}
            </div>
          )}
          <div key={location.pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
