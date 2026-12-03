import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpenCheck, LogIn } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';

export const PublicHeader: React.FC = () => {
  const { institution, logoDataUrl } = useAppData();
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  return (
    <header className="bg-gradient-to-r from-[#0f4624] via-[#1b7e3c] to-[#00632a] text-white shadow-md border-b border-[#84d325]/25">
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
          <div className="min-w-0">
            <p className="font-extrabold text-sm sm:text-base tracking-tight truncate">
              Rapor Digital
            </p>
            <p className="text-xs text-[#c8ffcb] truncate uppercase">
              {(institution?.school_name ?? 'MADRASAH DINIYAH PP. WAHYU HIDAYATUL ISLAM').replace(
                /PONDOK PESANTREN/gi,
                'PP.'
              )}
            </p>
          </div>
        </Link>

        {isHomePage && (
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#84d325] hover:bg-[#a6f94b] text-[#0f2000] text-xs sm:text-sm font-bold transition-all duration-200 hover:-translate-y-0.5 shrink-0 shadow-xs"
          >
            <LogIn className="w-4 h-4" />
            <span>Login Admin</span>
          </Link>
        )}
      </div>
    </header>
  );
};
