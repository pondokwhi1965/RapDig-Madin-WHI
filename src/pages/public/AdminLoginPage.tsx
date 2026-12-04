import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, Eye, EyeOff, Lock, LogIn, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import {
  clearFailedAttempts,
  getLockRemainingSeconds,
  recordFailedAttempt,
} from '../../utils/loginRateLimit';

export const AdminLoginPage: React.FC = () => {
  const { user, login } = useAuth();
  const { institution, logoDataUrl, appSettings, bgDataUrl, secretariatLogoDataUrl } = useAppData();
  const navigate = useNavigate();

  const showCustomBg =
    Boolean(bgDataUrl) &&
    (appSettings?.bg_target === 'LOGIN' || appSettings?.bg_target === 'BOTH');
  const footerPlacement = appSettings?.footer_placement ?? 'BELOW_CARD';
  const footerLogoLayout = appSettings?.footer_logo_layout ?? 'AUTO';
  const footerLogoSizePx = appSettings?.footer_logo_size_px ?? 28;
  const showFooterText = appSettings?.show_footer_text ?? false;
  const footerLayoutClass =
    footerLogoLayout === 'ROW'
      ? 'flex-row'
      : footerLogoLayout === 'STACK'
        ? 'flex-col'
        : 'flex-col sm:flex-row';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lockRemaining, setLockRemaining] = useState<number>(() =>
    getLockRemainingSeconds('admin_login')
  );

  useEffect(() => {
    if (lockRemaining <= 0) return;
    const timer = window.setInterval(() => {
      const rem = getLockRemainingSeconds('admin_login');
      setLockRemaining(rem);
      if (rem <= 0) {
        setError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockRemaining]);

  if (user) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentLock = getLockRemainingSeconds('admin_login');
    if (currentLock > 0) {
      setLockRemaining(currentLock);
      return;
    }
    setError(null);
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await login(username, password);
      if (res.ok) {
        clearFailedAttempts('admin_login');
        navigate('/admin', { replace: true });
      } else {
        const rate = recordFailedAttempt('admin_login');
        if (rate.lockedSeconds > 0) {
          setLockRemaining(rate.lockedSeconds);
          setError(null);
        } else {
          setError(
            `${res.error ?? 'Login gagal.'} (Percobaan salah ${rate.attempts}/${rate.maxAttempts})`
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="relative min-h-dvh overflow-hidden flex flex-col justify-center items-center px-4 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] bg-cover bg-center overscroll-none"
      style={
        showCustomBg && bgDataUrl
          ? {
              backgroundImage: `linear-gradient(rgba(10, 54, 26, 0.55), rgba(10, 54, 26, 0.55)), url(${bgDataUrl})`,
            }
          : {
              backgroundImage:
                'radial-gradient(rgba(27, 126, 60, 0.09) 1.25px, transparent 1.25px), linear-gradient(135deg, #f6fbf6 0%, #ebf5ec 52%, #dff0e2 100%)',
              backgroundSize: '22px 22px, 100% 100%',
            }
      }
    >
      {/* Dekorasi lembut Eco-Santri (GPU-friendly) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#84d325]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#1b7e3c]/12 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md eco-modal rounded-3xl overflow-hidden animate-fade-up">
        <div className="bg-gradient-to-br from-[#167a3b] via-[#2ea851] to-[#76cf2e] text-white px-6 py-8 text-center relative">
          <img
            src={logoDataUrl || '/logo-lembaga.png'}
            alt="Logo Lembaga"
            style={{
              width: `${appSettings?.logo_size_px ?? 85}px`,
              height: `${appSettings?.logo_size_px ?? 85}px`,
            }}
            className="object-contain mx-auto mb-3 drop-shadow-md"
          />
          <h1 className="text-xl sm:text-2xl font-extrabold leading-snug tracking-tight">
            Login Admin {appSettings?.app_name || 'Rapor Digital'}
          </h1>
          {(() => {
            const rawName =
              institution?.school_name?.trim() ||
              'MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM';
            const upper = rawName.toUpperCase();
            const prefix = 'MADRASAH DINIYAH ';
            if (upper.startsWith(prefix)) {
              const firstLine = rawName.slice(0, prefix.length).trim();
              const secondLine = rawName.slice(prefix.length).trim();
              return (
                <div className="mt-2 space-y-0.5">
                  <p className="text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                    {firstLine}
                  </p>
                  <p className="text-xs text-[#c8ffcb] font-medium uppercase">
                    {secondLine}
                  </p>
                </div>
              );
            }
            return (
              <p className="text-xs text-[#c8ffcb] mt-1 font-medium uppercase">
                {rawName}
              </p>
            );
          })()}
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4 bg-white">
          {lockRemaining > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm font-semibold flex items-center gap-2 animate-scale-in">
              <Clock className="w-4 h-4 shrink-0 text-amber-700" />
              <span>
                3 kali salah login. Silakan tunggu{' '}
                <strong className="font-mono">{lockRemaining} detik</strong> sebelum mencoba lagi.
              </span>
            </div>
          )}
          {error && lockRemaining <= 0 && (
            <div className="p-3 rounded-xl bg-[#ffdad6]/75 border border-[#ba1a1a]/30 text-[#93000a] text-xs sm:text-sm font-semibold animate-scale-in">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#0f2617] mb-1.5">Username</label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-[#4d6a55] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                autoComplete="username"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#d5e8d8] bg-white text-sm text-[#171d1a] focus:outline-none focus:border-[#1b7e3c] focus:ring-3 focus:ring-[#84d325]/25 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0f2617] mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#4d6a55] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                autoComplete="current-password"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#d5e8d8] bg-white text-sm text-[#171d1a] focus:outline-none focus:border-[#1b7e3c] focus:ring-3 focus:ring-[#84d325]/25 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4d6a55] hover:text-[#0f4624] transition-colors"
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || lockRemaining > 0}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#1b7e3c] via-[#289c4c] to-[#5cc232] hover:from-[#166a32] hover:to-[#4cb028] text-white text-sm font-bold shadow-md shadow-[#0f4624]/15 transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? 'Memproses...' : 'Masuk ke Panel Admin'}</span>
          </button>

          <div className="pt-3 border-t border-[#e8f4e8] text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b7e3c] hover:text-[#0f4624] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Portal Wali Santri</span>
            </Link>
          </div>
        </form>
      </div>

      <footer
        className={`relative z-10 px-4 text-center text-[11px] w-full max-w-md mx-auto flex justify-center ${
          footerPlacement === 'BOTTOM_PAGE' ? 'mt-auto pt-8' : 'mt-9 sm:mt-10'
        } ${showCustomBg && bgDataUrl ? 'text-white/90 drop-shadow-xs' : 'text-slate-600'}`}
      >
        <div className={`flex ${footerLayoutClass} items-center justify-center gap-1.5 sm:gap-2 mx-auto`}>
          {showFooterText && <p className="font-medium italic">dibuat dan dikelola oleh</p>}
          <img
            src={secretariatLogoDataUrl || '/logo-sekretariat.png'}
            alt="Logo Sekretariat"
            style={{ height: `${footerLogoSizePx}px` }}
            className="w-auto object-contain mx-auto sm:mx-0"
          />
        </div>
      </footer>
    </div>
  );
};
