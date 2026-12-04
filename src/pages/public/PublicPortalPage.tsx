import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Award,
  Camera,
  CheckCircle2,
  Clock,
  HelpCircle,
  ImagePlus,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PublicHeader } from '../../components/layout/PublicHeader';
import { PrintCover } from '../../components/print/PrintCover';
import { PrintIdentity } from '../../components/print/PrintIdentity';
import { PrintTranscript } from '../../components/print/PrintTranscript';
import { PrintPreviewModal } from '../../components/print/PrintPreviewModal';
import { ClassLedgerModal } from '../../components/shared/ClassLedgerModal';
import { EcoModal } from '../../components/shared/EcoModal';
import { useAppData } from '../../context/AppDataContext';
import type { Student } from '../../types';
import { classifyStudentsResidu, isValidNis } from '../../utils/validators';
import { buildWhatsappUrl } from '../../utils/whatsappHelper';
import {
  clearFailedAttempts,
  getLockRemainingSeconds,
  recordFailedAttempt,
} from '../../utils/loginRateLimit';

export const PublicPortalPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    loading,
    institution,
    activePeriod,
    periods,
    classes,
    students,
    subjects,
    subjectGrades,
    reportRecords,
    reportStatusMasters,
    layoutSettings,
    qrSigners,
    appSettings,
    kopDataUrl,
    logoDataUrl,
    footerDataUrl,
    bgDataUrl,
    secretariatLogoDataUrl,
  } = useAppData();

  const residuIds = useMemo(() => classifyStudentsResidu(students).allResiduIds, [students]);
  const [forgotNisOpen, setForgotNisOpen] = useState(false);

  const showCustomBg =
    Boolean(bgDataUrl) &&
    (appSettings?.bg_target === 'PORTAL' || appSettings?.bg_target === 'BOTH');
  const secretariatWa = appSettings?.secretariat_wa?.trim() || '085854772280';
  const enableManual = appSettings?.enable_portal_manual ?? true;
  const enableQrScan = appSettings?.enable_portal_qr_scan ?? true;
  const footerPlacement = appSettings?.footer_placement ?? 'BELOW_CARD';
  const footerLogoLayout = appSettings?.footer_logo_layout ?? 'AUTO';
  const footerLogoSizePx = appSettings?.footer_logo_size_px ?? 28;
  const showFooterText = appSettings?.show_footer_text ?? false;
  const [portalZoomPct, setPortalZoomPct] = useState<number>(100);
  const footerLayoutClass =
    footerLogoLayout === 'ROW'
      ? 'flex-row'
      : footerLogoLayout === 'STACK'
        ? 'flex-col'
        : 'flex-col sm:flex-row';
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [nisInput, setNisInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [errorAnimNonce, setErrorAnimNonce] = useState(0);
  const [verifiedStudent, setVerifiedStudent] = useState<Student | null>(null);

  const triggerFormError = (msg: string) => {
    setFormError(msg);
    setErrorAnimNonce((prev) => prev + 1);
  };
  const [checkMethod, setCheckMethod] = useState<'MANUAL' | 'QR'>('MANUAL');
  const [nisLockRemaining, setNisLockRemaining] = useState<number>(() =>
    getLockRemainingSeconds('portal_nis')
  );

  useEffect(() => {
    if (nisLockRemaining <= 0) return;
    const timer = window.setInterval(() => {
      const rem = getLockRemainingSeconds('portal_nis');
      setNisLockRemaining(rem);
      if (rem <= 0) {
        setFormError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [nisLockRemaining]);

  // QR Scanner refs & state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const [qrStatus, setQrStatus] = useState<'IDLE' | 'SCANNING' | 'ERROR'>('IDLE');
  const [qrErrorMsg, setQrErrorMsg] = useState<string | null>(null);
  const [qrRetryNonce, setQrRetryNonce] = useState(0);

  useEffect(() => {
    if (!enableManual && enableQrScan) {
      setCheckMethod('QR');
    } else if (enableManual && !enableQrScan) {
      setCheckMethod('MANUAL');
    }
  }, [enableManual, enableQrScan]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const handleQrPayload = (rawText: string): boolean => {
    const clean = rawText.trim();
    const match = clean.match(/\b(\d{8})\b/);
    const extractedNis = match ? match[1] : clean;
    if (!isValidNis(extractedNis)) {
      triggerFormError(`QR terdeteksi ("${clean}"), tetapi tidak memuat NIS 8 digit yang valid.`);
      return false;
    }
    const matched = students.find(
      (s) => s.nis === extractedNis && s.active_status === 'AKTIF'
    );
    if (!matched) {
      triggerFormError(`Santri aktif dengan NIS ${extractedNis} tidak ditemukan.`);
      return false;
    }
    setSelectedClassId(matched.class_id);
    setSelectedStudentId(matched.id);
    setNisInput(matched.nis);
    setVerifiedStudent(matched);
    setFormError(null);
    stopCamera();
    return true;
  };

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = canvasRef.current ?? document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data) {
          handleQrPayload(decoded.data);
        } else {
          triggerFormError('Kode QR tidak terbaca dari foto tersebut. Pastikan foto QR KTS jelas dan tidak buram.');
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.src = url;
    e.target.value = '';
  };

  useEffect(() => {
    if (verifiedStudent || checkMethod !== 'QR' || !enableQrScan) {
      stopCamera();
      setQrStatus('IDLE');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastScanAt = 0;

    const startScan = async () => {
      setQrErrorMsg(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setQrStatus('ERROR');
        setQrErrorMsg(
          window.isSecureContext
            ? 'Browser ini tidak mendukung akses kamera langsung. Gunakan tombol Ambil Foto QR di bawah.'
            : 'Akses kamera langsung memerlukan HTTPS atau localhost. Gunakan tombol Ambil Foto / Pilih Gambar QR di bawah.'
        );
        return;
      }
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setQrStatus('SCANNING');

        const tick = (now: number) => {
          if (cancelled || !videoRef.current) return;
          const video = videoRef.current;
          if (now - lastScanAt >= 180 && video.readyState >= 2 && video.videoWidth > 0) {
            lastScanAt = now;
            try {
              const canvas = canvasRef.current ?? document.createElement('canvas');
              if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
              }
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imgData.data, imgData.width, imgData.height, {
                  inversionAttempts: 'dontInvert',
                });
                if (code?.data) {
                  const ok = handleQrPayload(code.data);
                  if (ok) return;
                }
              }
            } catch {
              // Ignore transient frame decode errors
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setQrStatus('ERROR');
          setQrErrorMsg(
            'Izin kamera ditolak atau kamera sedang dipakai aplikasi lain. Izinkan akses kamera di browser atau gunakan Ambil Foto QR.'
          );
        }
      }
    };

    startScan();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [checkMethod, enableQrScan, verifiedStudent, students, qrRetryNonce]);

  const activeClasses = useMemo(() => classes.filter((c) => c.is_active), [classes]);

  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [autoHandledParams, setAutoHandledParams] = useState(false);

  const classActiveStudents = useMemo(
    () =>
      students
        .filter((s) => s.class_id === selectedClassId && s.active_status === 'AKTIF')
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, selectedClassId]
  );

  const selectedClassName =
    activeClasses.find((c) => c.id === selectedClassId)?.name ?? '[Kelas]';
  const selectedStudentName =
    classActiveStudents.find((s) => s.id === selectedStudentId)?.full_name ?? '[Nama Santri]';
  const forgotNisWaUrl = secretariatWa
    ? buildWhatsappUrl(
      secretariatWa,
      `Halo Admin Sekretariat, saya ingin tanya NIS atas nama ${selectedStudentName} kelas ${selectedClassName}`
    )
    : '';
  const generalHelpWaUrl = secretariatWa
    ? buildWhatsappUrl(
      secretariatWa,
      `Halo Admin Sekretariat, saya mengalami kendala saat mengecek Rapor Digital.`
    )
    : '';

  // Dukungan Deep Link WhatsApp: /?kelas={classId}&nis={nis}
  useEffect(() => {
    if (loading || autoHandledParams) return;
    const paramKelas = searchParams.get('kelas');
    const paramNis = searchParams.get('nis');
    if (paramKelas && paramNis) {
      const matched = students.find(
        (s) =>
          s.class_id === paramKelas &&
          s.nis === paramNis.trim() &&
          s.active_status === 'AKTIF'
      );
      setSelectedClassId(paramKelas);
      setNisInput(paramNis.trim());
      if (matched) {
        setSelectedStudentId(matched.id);
        setVerifiedStudent(matched);
        setFormError(null);
      } else {
        triggerFormError(
          'Tautan rapor tidak cocok dengan data santri aktif. Silakan periksa pilihan kelas dan NIS Anda.'
        );
      }
      setAutoHandledParams(true);
    }
  }, [loading, autoHandledParams, searchParams, students]);

  const handleClassChange = (classId: string) => {
    setSelectedClassId(classId);
    setSelectedStudentId('');
    setVerifiedStudent(null);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const currentLock = getLockRemainingSeconds('portal_nis');
    if (currentLock > 0) {
      setNisLockRemaining(currentLock);
      return;
    }
    setFormError(null);
    setVerifiedStudent(null);

    if (!selectedClassId) {
      triggerFormError('Silakan pilih kelas terlebih dahulu.');
      return;
    }
    if (!selectedStudentId) {
      triggerFormError('Silakan pilih nama santri.');
      return;
    }
    const cleanNis = nisInput.trim();
    if (!isValidNis(cleanNis)) {
      const rate = recordFailedAttempt('portal_nis');
      if (rate.lockedSeconds > 0) {
        setNisLockRemaining(rate.lockedSeconds);
      } else {
        triggerFormError(
          `NIS wajib diisi tepat 8 digit angka. (Percobaan salah ${rate.attempts}/${rate.maxAttempts})`
        );
      }
      return;
    }

    const candidate = classActiveStudents.find((s) => s.id === selectedStudentId);
    if (!candidate || candidate.nis !== cleanNis) {
      const rate = recordFailedAttempt('portal_nis');
      if (rate.lockedSeconds > 0) {
        setNisLockRemaining(rate.lockedSeconds);
      } else {
        triggerFormError(
          `NIS 8 digit tidak sesuai dengan santri yang dipilih. (Percobaan salah ${rate.attempts}/${rate.maxAttempts})`
        );
      }
      return;
    }

    clearFailedAttempts('portal_nis');
    setVerifiedStudent(candidate);
  };

  const handleReset = () => {
    setVerifiedStudent(null);
    setNisInput('');
    setFormError(null);
  };

  const verifiedClass = verifiedStudent
    ? classes.find((c) => c.id === verifiedStudent.class_id) ?? null
    : null;

  const verifiedRecord =
    verifiedStudent && activePeriod
      ? reportRecords.find(
        (r) => r.period_id === activePeriod.id && r.student_id === verifiedStudent.id
      ) ?? null
      : null;

  const statusCode = verifiedRecord?.release_status_code ?? 'TERBIT';
  const statusMaster =
    reportStatusMasters.find((m) => m.code === statusCode) ??
    reportStatusMasters.find((m) => m.code === 'TERBIT') ??
    null;

  const isVerifiedResidu = Boolean(verifiedStudent && residuIds.has(verifiedStudent.id));
  const isPublished =
    !isVerifiedResidu && (statusMaster ? statusMaster.is_published : statusCode === 'TERBIT');

  const verifiedClassSubjects = useMemo(
    () =>
      verifiedStudent
        ? subjects.filter((s) => s.class_id === verifiedStudent.class_id && s.is_active)
        : [],
    [subjects, verifiedStudent]
  );

  const verifiedClassStudents = useMemo(
    () =>
      verifiedStudent
        ? students
          .filter(
            (s) => s.class_id === verifiedStudent.class_id && s.active_status === 'AKTIF'
          )
          .sort((a, b) => a.full_name.localeCompare(b.full_name))
        : [],
    [students, verifiedStudent]
  );

  const verifiedClassPeriodGrades = useMemo(
    () =>
      verifiedStudent && activePeriod
        ? subjectGrades.filter(
          (g) =>
            g.period_id === activePeriod.id && g.class_id === verifiedStudent.class_id
        )
        : [],
    [subjectGrades, verifiedStudent, activePeriod]
  );

  const periodsForStudentPdf = useMemo(() => {
    if (!activePeriod) return [];
    const sameYear = periods
      .filter(
        (p) =>
          p.academic_year === activePeriod.academic_year &&
          Number(p.semester) <= Number(activePeriod.semester)
      )
      .sort((a, b) => Number(a.semester) - Number(b.semester));
    return sameYear.length > 0 ? sameYear : [activePeriod];
  }, [periods, activePeriod]);

  return (
    <div
      className="min-h-dvh flex flex-col bg-cover bg-center bg-fixed overscroll-none"
      style={
        showCustomBg && bgDataUrl
          ? {
            backgroundImage: `linear-gradient(rgba(10, 54, 26, 0.45), rgba(10, 54, 26, 0.45)), url(${bgDataUrl})`,
          }
          : {
            backgroundImage:
              'radial-gradient(rgba(27, 126, 60, 0.09) 1.25px, transparent 1.25px), linear-gradient(135deg, #f6fbf6 0%, #ebf5ec 52%, #dff0e2 100%)',
            backgroundSize: '22px 22px, 100% 100%',
          }
      }
    >
      <div className="no-print">
        <PublicHeader />
      </div>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 no-print">
        {/* Kartu Form Verifikasi 3 Langkah */}
        {!verifiedStudent && (
          <div className="max-w-xl mx-auto eco-modal rounded-2xl p-6 sm:p-8 animate-fade-up">
            <div className="flex flex-col items-center text-center gap-3 mb-6 pb-5 border-b border-[#d5e8d8]">
              <img
                src={logoDataUrl || '/logo-lembaga.png'}
                alt="Logo Lembaga"
                style={{
                  width: `${appSettings?.logo_size_px ?? 85}px`,
                  height: `${appSettings?.logo_size_px ?? 85}px`,
                }}
                className="object-contain shrink-0"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f2617]">
                  Cek Rapor Digital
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
                      <div className="mt-1.5 space-y-0.5">
                        <p className="text-sm sm:text-base font-extrabold tracking-wide text-[#0f4624] uppercase">
                          {firstLine}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4d6a55] font-medium uppercase">
                          {secondLine}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <p className="text-xs sm:text-sm text-[#4d6a55] mt-1 font-medium uppercase">
                      {rawName}
                    </p>
                  );
                })()}
              </div>
            </div>

            {activePeriod && (
              <div className="bg-whi-soft border border-emerald-200 rounded-xl px-4 py-2.5 mb-5 text-xs text-whi-dark font-medium">
                Periode Aktif: <strong>TP {activePeriod.academic_year}</strong> —{' '}
                <strong>Semester {activePeriod.semester}</strong>
              </div>
            )}

            {/* Pilihan 2 Metode Cek Rapor */}
            {enableManual && enableQrScan && (
              <div className="grid grid-cols-2 gap-2 mb-5 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setCheckMethod('MANUAL');
                    setFormError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all ${checkMethod === 'MANUAL'
                    ? 'bg-white text-whi-dark shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <Search className="w-4 h-4" />
                  <span>Input Manual</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCheckMethod('QR');
                    setFormError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all ${checkMethod === 'QR'
                    ? 'bg-white text-whi-dark shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>Scan QR KTS</span>
                </button>
              </div>
            )}

            {nisLockRemaining > 0 && (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm font-semibold flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 shrink-0 text-amber-700" />
                <span>
                  3 kali salah memasukkan NIS. Silakan tunggu{' '}
                  <strong className="font-mono">{nisLockRemaining} detik</strong> sebelum mencoba lagi.
                </span>
              </div>
            )}
            {formError && nisLockRemaining <= 0 && (
              <div
                key={errorAnimNonce}
                className="animate-shake p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2 mb-4 shadow-xs"
              >
                <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <div>
                  <p className="font-semibold text-rose-800 text-xs">Data Tidak Ditemukan / Tidak Valid</p>
                  <p>{formError}</p>
                </div>
              </div>
            )}

            {checkMethod === 'QR' && enableQrScan ? (
              <div key="qr-method" className="space-y-4 animate-scale-in">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-center space-y-1">
                  <p className="text-xs sm:text-sm font-bold text-[#0f4624] flex items-center justify-center gap-1.5">
                    <Camera className="w-4 h-4 text-whi-primary" />
                    <span>Arahkan kamera Anda ke KTS yang ada QR-nya</span>
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Pastikan pencahayaan cukup dan kode QR terlihat jelas di dalam bingkai kamera.
                  </p>
                </div>

                <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] flex items-center justify-center border-2 border-emerald-200">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  {qrStatus === 'SCANNING' && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-44 h-44 rounded-2xl border-2 border-[#a6f94b] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                    </div>
                  )}
                  {qrStatus === 'ERROR' && (
                    <div className="absolute inset-0 bg-slate-900/90 p-5 flex flex-col items-center justify-center text-center text-white space-y-3">
                      <AlertCircle className="w-8 h-8 text-amber-400" />
                      <p className="text-xs sm:text-sm text-slate-200">{qrErrorMsg}</p>
                      <button
                        type="button"
                        onClick={() => setQrRetryNonce((n) => n + 1)}
                        className="px-3.5 py-1.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold"
                      >
                        Coba Aktifkan Kamera Lagi
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center">
                  <input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleQrImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => qrFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-whi-dark text-xs font-semibold"
                  >
                    <ImagePlus className="w-4 h-4 text-whi-primary" />
                    <span>Ambil Foto / Pilih Gambar QR KTS</span>
                  </button>
                </div>
              </div>
            ) : (
              <form key="manual-method" onSubmit={handleSubmit} className="space-y-4 animate-scale-in">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    1. Pilih Kelas *
                  </label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-whi-primary"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {activeClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    2. Pilih Nama Santri *
                  </label>
                  <select
                    value={selectedStudentId}
                    disabled={!selectedClassId}
                    onChange={(e) => {
                      setSelectedStudentId(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-whi-primary"
                  >
                    <option value="">
                      {!selectedClassId
                        ? '-- Pilih kelas terlebih dahulu --'
                        : classActiveStudents.length === 0
                          ? '-- Belum ada santri aktif di kelas ini --'
                          : '-- Pilih Nama Santri --'}
                    </option>
                    {classActiveStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      3. Masukkan NIS (8 Digit Angka) *
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotNisOpen(true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-whi-primary hover:underline"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Lupa NIS?</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={nisInput}
                    onChange={(e) => {
                      setNisInput(e.target.value.replace(/\D/g, ''));
                      setFormError(null);
                    }}
                    placeholder="Contoh: 20250001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-whi-primary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={nisLockRemaining > 0}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Search className="w-4 h-4" />
                  <span>Tampilkan Rapor</span>
                </button>
              </form>
            )}

            {/* Bantuan Umum Sekretariat */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              {generalHelpWaUrl ? (
                <a
                  href={generalHelpWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-semibold border border-emerald-200 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Ada Kendala? Hubungi Admin Sekretariat</span>
                </a>
              ) : (
                <p className="text-center text-xs text-slate-400 italic">
                  Nomor WA Sekretariat belum diatur admin.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Pop-up Lupa NIS? */}
        <EcoModal
          open={forgotNisOpen}
          onClose={() => setForgotNisOpen(false)}
          title="Lupa NIS (Nomor Induk Santri)?"
          subtitle="Informasi pengecekan NIS 8 digit"
          icon={<HelpCircle className="w-5 h-5 text-[#a6f94b] shrink-0" />}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
              Silakan lihat <strong>KTS (Kartu Tanda Santri)</strong> Anda (NIS 8 Digit). Jika tetap mengalami kendala, silakan hubungi admin.
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setForgotNisOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold"
              >
                Tutup
              </button>
              {forgotNisWaUrl ? (
                <a
                  href={forgotNisWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#00632a] to-[#1b7e3c] text-white text-xs sm:text-sm font-semibold shadow-xs"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Tanya NIS ke Sekretariat</span>
                </a>
              ) : (
                <span className="text-xs text-rose-600 self-center">
                  Nomor WA Sekretariat belum diatur.
                </span>
              )}
            </div>
          </div>
        </EcoModal>

        {/* Hasil Verifikasi Santri */}
        {verifiedStudent && activePeriod && (
          <div key={verifiedStudent.id} className="space-y-4 animate-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-emerald-200 p-4 shadow-xs">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold animate-scale-in">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Data Santri Terverifikasi</span>
                </div>
                <p className="font-bold text-slate-900 text-base">
                  {verifiedStudent.full_name}{' '}
                  <span className="font-mono text-xs text-whi-primary">
                    ({verifiedStudent.nis})
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isPublished && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPrintOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Unduh / Cetak PDF Rapor</span>
                    </button>

                    {(layoutSettings?.show_class_ledger_in_portal ?? true) && (
                      <button
                        type="button"
                        onClick={() => setLedgerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-300 text-xs sm:text-sm font-semibold"
                      >
                        <Award className="w-4 h-4" />
                        <span>Lihat Leger Satu Kelas</span>
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Cek Santri Lain</span>
                </button>
              </div>
            </div>

            {isPublished ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-emerald-100 px-3.5 py-2 shadow-2xs">
                  <span className="text-xs font-semibold text-slate-600">
                    Tampilan Dokumen: <strong className="text-whi-dark">Standar Kertas A4 (210 × 297 mm)</strong>
                  </span>
                  <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-lg px-2 py-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setPortalZoomPct((z) => Math.max(40, z - 10))}
                      className="p-1 rounded hover:bg-white text-slate-700"
                      title="Perkecil"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono font-bold w-11 text-center text-slate-800">
                      {portalZoomPct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setPortalZoomPct((z) => Math.min(140, z + 10))}
                      className="p-1 rounded hover:bg-white text-slate-700"
                      title="Perbesar"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    {portalZoomPct !== 100 && (
                      <button
                        type="button"
                        onClick={() => setPortalZoomPct(100)}
                        className="ml-1 px-2 py-0.5 rounded bg-white text-[11px] font-semibold text-whi-primary border border-emerald-200"
                      >
                        100%
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-auto rounded-2xl bg-slate-800/85 p-3 sm:p-6 shadow-inner">
                  <div
                    className="space-y-6 mx-auto"
                    style={{
                      width: '210mm',
                      minWidth: '210mm',
                      zoom: portalZoomPct / 100,
                    }}
                  >
                    {layoutSettings?.show_cover_in_portal && (
                      <PrintCover
                        student={verifiedStudent}
                        institution={institution}
                        layoutSettings={layoutSettings}
                        logoDataUrl={logoDataUrl}
                        footerDataUrl={footerDataUrl}
                      />
                    )}
                    {layoutSettings?.show_identity_in_portal && (
                      <PrintIdentity
                        student={verifiedStudent}
                        classRoom={verifiedClass}
                        institution={institution}
                        layoutSettings={layoutSettings}
                        qrSigners={qrSigners}
                        kopDataUrl={kopDataUrl}
                        logoDataUrl={logoDataUrl}
                        footerDataUrl={footerDataUrl}
                      />
                    )}
                    {(layoutSettings?.show_transcript_in_portal ?? true) && (
                      <PrintTranscript
                        student={verifiedStudent}
                        classRoom={verifiedClass}
                        period={activePeriod}
                        subjects={verifiedClassSubjects}
                        grades={subjectGrades}
                        record={verifiedRecord}
                        institution={institution}
                        layoutSettings={layoutSettings}
                        qrSigners={qrSigners}
                        kopDataUrl={kopDataUrl}
                        logoDataUrl={logoDataUrl}
                        footerDataUrl={footerDataUrl}
                        isPortalView={true}
                      />
                    )}
                  </div>
                </div>
              </div>
            ) : isVerifiedResidu ? (
              <div className="max-w-xl mx-auto bg-white rounded-2xl border-2 border-rose-300 p-6 sm:p-8 text-center shadow-xs space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
                  <Lock className="w-7 h-7" />
                </div>
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold mb-2">
                    Status Data: RESIDU
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">
                    Rapor Belum Dapat Ditampilkan
                  </h2>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Data identitas santri pada sistem masih berstatus <strong>RESIDU</strong> (belum lengkap / format nomor belum sesuai / NIS ganda), sehingga penayangan rapor dikunci sementara. Silakan hubungi Admin Sekretariat untuk melengkapi data.
                </p>
              </div>
            ) : (
              /* Status != TERBIT: Nilai & PDF dikunci sepenuhnya */
              <div className="max-w-xl mx-auto bg-white rounded-2xl border-2 border-amber-300 p-6 sm:p-8 text-center shadow-xs space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                  <Lock className="w-7 h-7" />
                </div>
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold mb-2">
                    Rapor Belum Dapat Ditampilkan
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">
                    {statusMaster?.title ?? 'Rapor Ditahan Sementara'}
                  </h2>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {statusMaster?.message_body ??
                    'Rapor santri yang bersangkutan saat ini belum diterbitkan.'}
                </p>
                {statusMaster?.action_instruction && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs sm:text-sm text-amber-900 text-left">
                    <p className="font-bold mb-1">Arahan Tindak Lanjut:</p>
                    <p>{statusMaster.action_instruction}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {footerPlacement === 'BELOW_CARD' && (
          <footer
            className={`mt-4 pb-[env(safe-area-inset-bottom)] px-4 text-center text-[11px] w-full flex justify-center no-print ${showCustomBg && bgDataUrl ? 'text-white/90 drop-shadow-xs' : 'text-slate-600'
              }`}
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
        )}
      </main>

      {footerPlacement === 'BOTTOM_PAGE' && (
        <footer
          className={`pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] px-4 text-center text-[11px] w-full flex justify-center no-print ${showCustomBg && bgDataUrl ? 'text-white/90 drop-shadow-xs' : 'text-slate-600'
            }`}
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
      )}

      {/* Modal Leger Satu Kelas */}
      {verifiedStudent && activePeriod && (
        <ClassLedgerModal
          open={ledgerOpen}
          onClose={() => setLedgerOpen(false)}
          classNameLabel={verifiedClass?.name ?? ''}
          periodLabel={`TP ${activePeriod.academic_year} • Semester ${activePeriod.semester}`}
          highlightStudentId={verifiedStudent.id}
          activeStudents={verifiedClassStudents}
          classSubjects={verifiedClassSubjects}
          periodGrades={verifiedClassPeriodGrades}
        />
      )}

      {/* Modal Unduh / Cetak PDF Rapor Anak */}
      {verifiedStudent && isPublished && (
        <PrintPreviewModal
          open={printOpen}
          onClose={() => setPrintOpen(false)}
          packageMode="TRANSCRIPT_FROM_S1"
          targetStudents={[verifiedStudent]}
          classes={classes}
          periodsToPrint={periodsForStudentPdf}
          subjects={subjects}
          subjectGrades={subjectGrades}
          reportRecords={reportRecords}
          institution={institution}
          layoutSettings={layoutSettings}
          qrSigners={qrSigners}
          kopDataUrl={kopDataUrl}
          logoDataUrl={logoDataUrl}
          footerDataUrl={footerDataUrl}
        />
      )}
    </div>
  );
};
