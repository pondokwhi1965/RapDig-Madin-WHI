import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpenCheck, LogIn, RefreshCw } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';

export const PublicHeader: React.FC = () => {
  const { appSettings, logoDataUrl, refresh } = useAppData();
  const [refreshing, setRefreshing] = useState(false);
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <header className="bg-gradient-to-r from-[#0f4624] via-[#1b7e3c] to-[#00632a] text-white shadow-md border-b border-[#84d325]/25 pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 min-w-0 group">
          {logoDataUrl ? (
            <img
              src={logoDataUrl}
              alt="Logo Lembaga"
              className="w-10 h-10 rounded-xl object-contain bg-white p-1 shrink-0 shadow-xs transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1b7e3c] to-[#84d325] flex items-center justify-center shrink-0 border border-white/25 shadow-sm transition-transform duration-200 group-hover:scale-105">
              <BookOpenCheck className="w-6 h-6 text-white" />
            </div>
          )}
          <div className="min-w-0 leading-tight">
            <p className="font-extrabold text-lg sm:text-xl tracking-tight truncate">
              {appSettings?.app_name || 'Rapor Digital'}
            </p>
            <p className="text-xs sm:text-sm font-semibold text-[#c8ffcb] tracking-wide truncate">
              MyWHI
            </p>
          </div>
        </Link>

        {isHomePage && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Muat Ulang Data Rapor"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs sm:text-sm font-semibold transition-all duration-200 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#84d325] hover:bg-[#a6f94b] text-[#0f2000] text-xs sm:text-sm font-bold transition-all duration-200 hover:-translate-y-0.5 shrink-0 shadow-xs"
            >
              <LogIn className="w-4 h-4" />
              <span>Login</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
};
