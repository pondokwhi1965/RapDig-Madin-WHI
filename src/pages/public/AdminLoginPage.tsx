import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { EcoModal } from '../../components/shared/EcoModal';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { dataRepository } from '../../repositories';
import {
  clearFailedAttempts,
  getLockRemainingSeconds,
  getLockStartedAt,
  recordFailedAttempt,
} from '../../utils/loginRateLimit';
import { captureLoginSecurityData } from '../../utils/loginSecurityCapture';

export const AdminLoginPage: React.FC = () => {
  const { user, login } = useAuth();
  const {
    institution,
    logoDataUrl,
    appSettings,
    bgDataUrl,
    secretariatLogoDataUrl,
    users,
    approvalRequests,
    refresh,
  } = useAppData();
  const navigate = useNavigate();

  const maxLoginAttempts = appSettings?.login_max_attempts ?? 3;
  const lockLoginSeconds = appSettings?.login_lock_seconds ?? 60;
  const requireSecurityCapture = Boolean(appSettings?.login_require_security_capture);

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
  const [resetNotice, setResetNotice] = useState<string | null>(() => {
    try {
      const mins = sessionStorage.getItem('rapdig_idle_logout_reason');
      if (mins) {
        sessionStorage.removeItem('rapdig_idle_logout_reason');
        return `Sesi Anda otomatis keluar karena tidak ada aktivitas selama ${mins} menit.`;
      }
    } catch {
      // Ignore
    }
    return null;
  });
  const [requestingReset, setRequestingReset] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [securityBlockReason, setSecurityBlockReason] = useState<string | null>(null);
  const [lockRemaining, setLockRemaining] = useState<number>(() =>
    getLockRemainingSeconds('admin_login')
  );

  // Jika Super Admin menyetujui reset password untuk username yang sedang terkunci, buka kunci otomatis
  useEffect(() => {
    if (lockRemaining <= 0 || !username.trim()) return;
    const clean = username.trim().toLowerCase();
    const lockedAt = getLockStartedAt('admin_login') ?? 0;
    const approved = approvalRequests.find((r) => {
      if (r.request_type !== 'PASSWORD_RESET_REQUEST' || r.status !== 'APPROVED') return false;
      if (!r.reviewed_at || new Date(r.reviewed_at).getTime() < lockedAt) return false;
      try {
        const parsed = JSON.parse(r.payload_json || '{}') as { username?: string };
        return (parsed.username ?? '').toLowerCase() === clean;
      } catch {
        return false;
      }
    });
    if (approved) {
      clearFailedAttempts('admin_login');
      setLockRemaining(0);
      setError(null);
      setResetNotice('Password Anda telah direset oleh Super Admin. Silakan login dengan password baru.');
    }
  }, [approvalRequests, lockRemaining, username]);

  const isLocked = lockRemaining > 0;
  useEffect(() => {
    if (!isLocked) return;
    const timer = window.setInterval(() => {
      const rem = getLockRemainingSeconds('admin_login');
      setLockRemaining(rem);
      if (rem <= 0) {
        setError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLocked]);

  if (user) {
    return <Navigate to="/admin" replace />;
  }

  const handleRequestPasswordReset = async () => {
    setError(null);
    setResetNotice(null);
    const clean = username.trim().toLowerCase();
    if (!clean) {
      setError('Masukkan username akun Anda pada kolom Username terlebih dahulu, lalu klik Minta Reset.');
      return;
    }
    setRequestingReset(true);
    try {
      const allUsers = users.length > 0 ? users : await dataRepository.list('users');
      const matched = allUsers.find((u) => u.username.toLowerCase() === clean);
      if (!matched) {
        setError(`Akun dengan username "${username.trim()}" tidak ditemukan.`);
        return;
      }
      const existingPending = approvalRequests.find(
        (r) =>
          r.request_type === 'PASSWORD_RESET_REQUEST' &&
          r.status === 'PENDING' &&
          r.requested_by_user_id === matched.id
      );
      if (existingPending) {
        setResetNotice(
          `Permintaan reset password untuk "${matched.username}" sudah dikirim ke Super Admin. Silakan tunggu.`
        );
        return;
      }
      await dataRepository.create('approval_requests', {
        request_type: 'PASSWORD_RESET_REQUEST',
        status: 'PENDING',
        requested_by_user_id: matched.id,
        requested_by_name: `${matched.full_name} (${matched.username})`,
        class_id: matched.assigned_class_ids?.[0] ?? '',
        student_id: null,
        subject_id: null,
        period_id: null,
        title: `Permintaan Reset Password: ${matched.username}`,
        description: `Admin "${matched.username}" terkunci karena melebihi batas salah login dan meminta reset password ke Super Admin.`,
        payload_json: JSON.stringify({
          username: matched.username,
          lockedAt: getLockStartedAt('admin_login') ?? Date.now(),
        }),
        reviewed_by_user_id: null,
        reviewed_by_name: null,
        reviewed_at: null,
        review_note: null,
      });
      await dataRepository.logActivity(
        'REQUEST_PASSWORD_RESET',
        `Admin "${matched.username}" mengirim permintaan reset password ke Super Admin saat login terkunci.`,
        { user_id: matched.id, actor_name: matched.full_name }
      );
      await refresh();
      setResetNotice(
        `Permintaan reset password untuk "${matched.username}" berhasil dikirim ke Super Admin.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim permintaan reset password.');
    } finally {
      setRequestingReset(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentLock = getLockRemainingSeconds('admin_login');
    if (currentLock > 0) {
      setLockRemaining(currentLock);
      return;
    }
    setError(null);
    setResetNotice(null);
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const securityCapture = requireSecurityCapture ? await captureLoginSecurityData() : null;
      if (
        requireSecurityCapture &&
        !securityCapture?.location &&
        !securityCapture?.photoDataUrl
      ) {
        setSecurityBlockReason(
          `${securityCapture?.locationNote ?? 'Lokasi tidak tersedia'} • ${
            securityCapture?.cameraNote ?? 'Kamera tidak tersedia'
          }`
        );
        return;
      }
      const res = await login(username, password, securityCapture);
      if (res.ok) {
        clearFailedAttempts('admin_login');
        navigate('/admin', { replace: true });
      } else {
        const rate = recordFailedAttempt('admin_login', {
          maxAttempts: maxLoginAttempts,
          lockSeconds: lockLoginSeconds,
        });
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
        <div className="bg-gradient-to-br from-[#09351a] via-[#0f5228] to-[#1a7a3b] text-white px-6 py-8 text-center relative">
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
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm space-y-2.5 animate-scale-in">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold flex items-start gap-2">
                  <Clock className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                  <span>
                    Gagal login {maxLoginAttempts} kali. Silakan tunggu{' '}
                    <strong className="font-mono text-amber-950">
                      {lockRemaining >= 60
                        ? `${Math.floor(lockRemaining / 60)}m ${String(lockRemaining % 60).padStart(2, '0')}d`
                        : `${lockRemaining} detik`}
                    </strong>{' '}
                    sebelum mencoba lagi.
                  </span>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 font-mono text-[11px] font-bold">
                  {lockRemaining}s
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/80">
                <span className="text-[11px] text-amber-800">
                  Butuh akses segera? Ajukan reset ke Super Admin.
                </span>
                <button
                  type="button"
                  disabled={requestingReset}
                  onClick={handleRequestPasswordReset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{requestingReset ? 'Mengirim...' : 'Minta Reset'}</span>
                </button>
              </div>
            </div>
          )}
          {resetNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs sm:text-sm font-semibold animate-scale-in">
              {resetNotice}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-[#ffdad6]/75 border border-[#ba1a1a]/30 text-[#93000a] text-xs sm:text-sm font-semibold animate-scale-in">
              {error}
            </div>
          )}
          {requireSecurityCapture && (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-whi-primary shrink-0" />
                <span>Keamanan Login Aktif</span>
              </span>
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
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] hover:from-[#083518] hover:to-[#156930] text-white text-sm font-bold shadow-md shadow-[#09351a]/20 transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60"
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

      <EcoModal
        open={Boolean(securityBlockReason)}
        onClose={() => setSecurityBlockReason(null)}
        title="Verifikasi Keamanan Login"
        icon={<ShieldAlert className="w-5 h-5 text-amber-300 shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm space-y-1.5">
            <p className="font-bold">
              Perangkat mendeteksi hal yang aneh, apakah ini Anda?
            </p>
            <p className="text-xs text-amber-900 leading-relaxed">
              Ini demi keamanan data. Anda wajib mengaktifkan izin <strong>Lokasi</strong> atau{' '}
              <strong>Kamera</strong> pada browser agar dapat masuk ke Panel Admin.
            </p>
            {securityBlockReason && (
              <p className="text-[11px] text-amber-800 pt-1 border-t border-amber-200/80">
                Detail: {securityBlockReason}
              </p>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSecurityBlockReason(null)}
              className="px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold"
            >
              Mengerti
            </button>
          </div>
        </div>
      </EcoModal>
    </div>
  );
};
