import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Database,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { activeDatabaseMode, dataRepository } from '../../repositories';
import { useAppData } from '../../context/AppDataContext';
import {
  clearDbQuotaWarning,
  DB_QUOTA_EVENT,
  getStoredDbQuotaWarning,
  isFirestoreQuotaError,
  reportDbQuotaWarning,
} from '../../utils/dbQuotaHelper';

const FIREBASE_SPARK_STORAGE_BYTES = 1024 * 1024 * 1024; // 1 GiB

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ConnectivityStatusBadge: React.FC = () => {
  const {
    refresh,
    institution,
    periods,
    users,
    classes,
    students,
    subjects,
    allExamSettings,
    subjectGrades,
    reportRecords,
    reportStatusMasters,
    qrSigners,
    layoutSettings,
    appSettings,
    approvalRequests,
    gradeLocks,
    activityLogs,
    logoDataUrl,
    kopDataUrl,
    footerDataUrl,
    bgDataUrl,
    secretariatLogoDataUrl,
  } = useAppData();
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isDbConnected, setIsDbConnected] = useState<boolean>(true);
  const [dbQuotaWarning, setDbQuotaWarning] = useState<string | null>(() =>
    getStoredDbQuotaWarning()
  );
  const [checking, setChecking] = useState<boolean>(false);
  const [popoverOpen, setPopoverOpen] = useState<boolean>(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState<boolean>(false);
  const [clearingCache, setClearingCache] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const checkDatabaseConnection = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setIsDbConnected(false);
      return;
    }
    setChecking(true);
    try {
      await dataRepository.list('institutions');
      setIsOnline(true);
      setIsDbConnected(true);
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        const msg =
          err instanceof Error ? err.message : 'Kuota / kapasitas Firebase Firestore penuh.';
        reportDbQuotaWarning(msg);
        setDbQuotaWarning(msg);
        setIsOnline(true);
        setIsDbConnected(false);
      } else {
        setIsDbConnected(false);
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkDatabaseConnection();

    const handleOnline = () => {
      setIsOnline(true);
      void checkDatabaseConnection();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setIsDbConnected(false);
    };
    const handleQuotaEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ reason?: string | null }>).detail;
      setDbQuotaWarning(detail?.reason ?? null);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(DB_QUOTA_EVENT, handleQuotaEvent);
    const interval = window.setInterval(() => {
      void checkDatabaseConnection();
    }, 45000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(DB_QUOTA_EVENT, handleQuotaEvent);
      window.clearInterval(interval);
    };
  }, [checkDatabaseConnection]);

  // Wajib tutup otomatis jika klik di luar kontainer popover
  useEffect(() => {
    if (!popoverOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [popoverOpen]);

  const allHealthy = isOnline && isDbConnected && !dbQuotaWarning;
  const hasWarning = !isOnline || !isDbConnected || Boolean(dbQuotaWarning);

  const { estimatedBytes, usagePercent, usageLabel } = useMemo(() => {
    const jsonStr = JSON.stringify([
      institution,
      periods,
      users,
      classes,
      students,
      subjects,
      allExamSettings,
      subjectGrades,
      reportRecords,
      reportStatusMasters,
      qrSigners,
      layoutSettings,
      appSettings,
      approvalRequests,
      gradeLocks,
      activityLogs,
    ]);
    const assetsBytes =
      (logoDataUrl?.length ?? 0) +
      (kopDataUrl?.length ?? 0) +
      (footerDataUrl?.length ?? 0) +
      (bgDataUrl?.length ?? 0) +
      (secretariatLogoDataUrl?.length ?? 0);
    const totalBytes = new TextEncoder().encode(jsonStr).length + assetsBytes;
    const pct = Math.min(100, (totalBytes / FIREBASE_SPARK_STORAGE_BYTES) * 100);
    const label = pct >= 1 ? `${pct.toFixed(1)}%` : `${pct.toFixed(2)}%`;
    return { estimatedBytes: totalBytes, usagePercent: pct, usageLabel: label };
  }, [
    institution,
    periods,
    users,
    classes,
    students,
    subjects,
    allExamSettings,
    subjectGrades,
    reportRecords,
    reportStatusMasters,
    qrSigners,
    layoutSettings,
    appSettings,
    approvalRequests,
    gradeLocks,
    activityLogs,
    logoDataUrl,
    kopDataUrl,
    footerDataUrl,
    bgDataUrl,
    secretariatLogoDataUrl,
  ]);

  const handleRefresh = async () => {
    await checkDatabaseConnection();
    if (navigator.onLine) {
      await refresh();
    } else {
      window.location.reload();
    }
  };

  const handleClearLocalCache = async () => {
    setClearingCache(true);
    try {
      try {
        localStorage.clear();
      } catch {
        // ignore
      }
      try {
        sessionStorage.clear();
      } catch {
        // ignore
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } finally {
      window.location.reload();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {/* 1. Indikator Status Utama (Header/Navbar) */}
      <button
        type="button"
        onClick={() => setPopoverOpen((v) => !v)}
        aria-expanded={popoverOpen}
        aria-label="Status Konektivitas Aplikasi"
        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border text-[11px] sm:text-xs font-extrabold tracking-wide transition-all cursor-pointer ${
          allHealthy
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            : !isOnline
              ? 'bg-rose-600 text-white border-rose-700 animate-pulse shadow-sm shadow-rose-500/30'
              : 'bg-amber-400 text-amber-950 border-amber-500 animate-pulse shadow-sm shadow-amber-500/30'
        }`}
      >
        {allHealthy ? (
          <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : (
          <CloudOff className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>
          {!isOnline
            ? 'OFFLINE'
            : dbQuotaWarning
              ? 'DB PENUH'
              : activeDatabaseMode === 'cloud' && isDbConnected
                ? `ONLINE • ${usageLabel}`
                : 'ONLINE'}
        </span>
        {hasWarning && <AlertTriangle className="w-3 h-3 shrink-0" />}
      </button>

      {/* 2. Popover Status Jaringan (Anchored Dropdown Pop-up) */}
      {popoverOpen && (
        <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-slate-200 shadow-xl p-4 z-50 space-y-3 animate-scale-in">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Status Konektivitas
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                allHealthy
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {allHealthy ? 'Sistem Normal' : 'Perlu Perhatian'}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            {/* Indikator Internet */}
            <div
              className={`flex items-center justify-between p-2.5 rounded-xl border ${
                isOnline
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {isOnline ? (
                  <Wifi className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <WifiOff className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{isOnline ? 'Terhubung ke Internet' : 'Tidak Ada Koneksi'}</span>
              </div>
              <span
                className={`w-2 h-2 rounded-full ${
                  isOnline ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
            </div>

            {/* Indikator Database */}
            <div
              className={`p-2.5 rounded-xl border space-y-2 ${
                dbQuotaWarning
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : isDbConnected
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold">
                  <Database
                    className={`w-4 h-4 shrink-0 ${
                      dbQuotaWarning
                        ? 'text-rose-600'
                        : isDbConnected
                          ? 'text-emerald-600'
                          : 'text-amber-600'
                    }`}
                  />
                  <span>
                    {dbQuotaWarning
                      ? 'Firebase Penuh / Kuota Habis'
                      : isDbConnected
                        ? 'Terhubung ke Database'
                        : 'Database Offline'}
                  </span>
                </div>
                {activeDatabaseMode === 'cloud' && isDbConnected && !dbQuotaWarning ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                    {usageLabel}
                  </span>
                ) : (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      dbQuotaWarning
                        ? 'bg-rose-500'
                        : isDbConnected
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                    }`}
                  />
                )}
              </div>

              {activeDatabaseMode === 'cloud' && isDbConnected && (
                <div className="space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-emerald-200/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        usagePercent >= 90
                          ? 'bg-rose-600'
                          : usagePercent >= 70
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.max(2, usagePercent)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-emerald-800/80 flex items-center justify-between">
                    <span>Estimasi Pemakaian Firebase</span>
                    <span className="font-mono font-semibold">
                      {formatByteSize(estimatedBytes)} / 1 GB
                    </span>
                  </p>
                </div>
              )}
            </div>

            {dbQuotaWarning && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-1.5">
                <p className="font-semibold">
                  Kapasitas atau kuota baca/tulis Firebase penuh. Segera cadangkan data atau beralih ke MySQL.
                </p>
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to="/admin/pengaturan/backup"
                    onClick={() => setPopoverOpen(false)}
                    className="font-bold text-rose-700 hover:underline"
                  >
                    Buka Backup &amp; MySQL →
                  </Link>
                  <button
                    type="button"
                    onClick={() => clearDbQuotaWarning()}
                    className="text-slate-500 hover:text-slate-700 font-semibold"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-1 space-y-2">
            {/* 3. Tombol Refresh Halaman */}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={checking}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Memeriksa Koneksi...' : 'Refresh Halaman'}</span>
            </button>

            {/* 4. Tombol Hapus Cache Lokal Aplikasi */}
            <button
              type="button"
              onClick={() => {
                setPopoverOpen(false);
                setConfirmClearOpen(true);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Cache Lokal Aplikasi</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Modal Konfirmasi Pembersihan Cache (Full-Screen Overlay) */}
      {confirmClearOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[120] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-up">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md bg-white rounded-2xl border border-rose-200 shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Hapus Cache Lokal Aplikasi?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    Apakah Anda yakin ingin menghapus seluruh cache lokal aplikasi? Data yang belum tersimpan mungkin akan hilang.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={clearingCache}
                  onClick={() => setConfirmClearOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={clearingCache}
                  onClick={handleClearLocalCache}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-xs"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{clearingCache ? 'Menghapus...' : 'Ya, Hapus Cache'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
