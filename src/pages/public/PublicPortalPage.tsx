import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  HelpCircle,
  Lock,
  MessageCircle,
  QrCode,
  RotateCcw,
  Search,
  ShieldCheck,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PrintCover } from '../../components/print/PrintCover';
import { PrintIdentity } from '../../components/print/PrintIdentity';
import { PrintTranscript } from '../../components/print/PrintTranscript';
import { ClassLedgerModal } from '../../components/shared/ClassLedgerModal';
import { EcoModal } from '../../components/shared/EcoModal';
import { useAppData } from '../../context/AppDataContext';
import {
  DEFAULT_PORTAL_UNPUBLISHED_STATUSES,
  INDIVIDUAL_RELEASE_STATUSES,
  PORTAL_UNPUBLISHED_PRESETS,
} from '../../constants';
import { dataRepository } from '../../repositories';
import type { PaperSize, Student } from '../../types';
import { classifyStudentsResidu, isValidNis } from '../../utils/validators';
import { buildWhatsappUrl } from '../../utils/whatsappHelper';
import { exportReportSheetsToPdf } from '../../utils/pdfExporter';
import { getReportStyleClasses } from '../../utils/reportStyleHelper';
import { getReportStatusVisual } from '../../utils/reportStatusVisuals';
import {
  clearFailedAttempts,
  getLockRemainingSeconds,
  recordFailedAttempt,
} from '../../utils/loginRateLimit';

export const PublicPortalPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    loading,
    institution,
    activePeriod,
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
    refresh,
  } = useAppData();

  const residuIds = useMemo(() => classifyStudentsResidu(students).allResiduIds, [students]);
  const [forgotNisOpen, setForgotNisOpen] = useState(false);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionRequester, setCorrectionRequester] = useState('');
  const [correctionWa, setCorrectionWa] = useState('');
  const [correctionText, setCorrectionText] = useState('');
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);
  const [correctionFeedback, setCorrectionFeedback] = useState<string | null>(null);
  const [correctionError, setCorrectionError] = useState<string | null>(null);

  const showCustomBg =
    Boolean(bgDataUrl) &&
    (appSettings?.bg_target === 'PORTAL' || appSettings?.bg_target === 'BOTH');
  const secretariatWa = appSettings?.secretariat_wa?.trim() || '085854772280';
  const portalReleaseStatus = appSettings?.portal_release_status ?? 'TAYANG';
  const portalUnpublishedReason = appSettings?.portal_unpublished_reason ?? 'BELUM_DIBUKA';
  const customUnpublishedStatuses =
    appSettings?.portal_unpublished_statuses && appSettings.portal_unpublished_statuses.length > 0
      ? appSettings.portal_unpublished_statuses
      : DEFAULT_PORTAL_UNPUBLISHED_STATUSES;
  const matchedUnpublishedItem =
    customUnpublishedStatuses.find((item) => item.code === portalUnpublishedReason) ??
    PORTAL_UNPUBLISHED_PRESETS[
      portalUnpublishedReason as keyof typeof PORTAL_UNPUBLISHED_PRESETS
    ] ??
    customUnpublishedStatuses[0];
  const portalUnpublishedTitle =
    appSettings?.portal_unpublished_title?.trim() || matchedUnpublishedItem?.title || 'Cek Rapor Belum Dibuka';
  const portalUnpublishedMessage =
    appSettings?.portal_unpublished_message?.trim() ||
    matchedUnpublishedItem?.message ||
    'Akses pengecekan rapor digital belum dibuka.';
  const portalUnpublishedNote = appSettings?.portal_unpublished_note?.trim() || '';
  const isPortalGloballyUnpublished = portalReleaseStatus === 'TIDAK_TAYANG';
  const enableManual = appSettings?.enable_portal_manual ?? true;
  const enableQrScan = appSettings?.enable_portal_qr_scan ?? true;
  const skipNisCheck = Boolean(appSettings?.portal_skip_nis);
  const footerPlacement = appSettings?.footer_placement ?? 'BELOW_CARD';
  const footerLogoLayout = appSettings?.footer_logo_layout ?? 'AUTO';
  const footerLogoSizePx = appSettings?.footer_logo_size_px ?? 28;
  const showFooterText = appSettings?.show_footer_text ?? false;
  const [portalZoomPct, setPortalZoomPct] = useState<number>(100);
  const [selectedPaperSize, setSelectedPaperSize] = useState<PaperSize>(
    layoutSettings?.paper_size ?? 'A4'
  );
  const portalContainerRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState<number>(1);
  const [sheetsHeight, setSheetsHeight] = useState<number>(0);

  useEffect(() => {
    setSelectedPaperSize(layoutSettings?.paper_size ?? 'A4');
  }, [layoutSettings?.paper_size]);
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
  const lastLoggedStudentIdRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [qrStatus, setQrStatus] = useState<'IDLE' | 'SCANNING' | 'ERROR'>('IDLE');
  const [qrErrorMsg, setQrErrorMsg] = useState<string | null>(null);
  const [qrRetryNonce, setQrRetryNonce] = useState(0);

  useEffect(() => {
    if (!verifiedStudent) {
      lastLoggedStudentIdRef.current = null;
      return;
    }
    if (lastLoggedStudentIdRef.current === verifiedStudent.id) return;
    lastLoggedStudentIdRef.current = verifiedStudent.id;
    const cls = classes.find((c) => c.id === verifiedStudent.class_id);
    const className = cls?.name ?? '-';
    void (async () => {
      try {
        await dataRepository.logActivity(
          'PUBLIC_CHECK_RAPOR',
          `Cek rapor santri ${verifiedStudent.full_name} (NIS ${verifiedStudent.nis}, Kelas ${className})`,
          { user_id: null, actor_name: 'PUBLIK' },
          {
            public_nis: verifiedStudent.nis,
            public_student_name: verifiedStudent.full_name,
            public_class_name: className,
          }
        );
        await refresh();
      } catch {
        // Abaikan jika gagal mencatat log publik
      }
    })();
  }, [verifiedStudent, classes, refresh]);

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
    setSearchParams({ nis: matched.nis }, { replace: true });
    setFormError(null);
    stopCamera();
    return true;
  };

  useEffect(() => {
    if (isPortalGloballyUnpublished || verifiedStudent || checkMethod !== 'QR' || !enableQrScan) {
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
  }, [checkMethod, enableQrScan, verifiedStudent, students, qrRetryNonce, isPortalGloballyUnpublished]);

  const activeClasses = useMemo(() => classes.filter((c) => c.is_active), [classes]);

  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const portalSheetsRef = useRef<HTMLDivElement | null>(null);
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

  // Dukungan Deep Link WhatsApp: /?nis={nis} (dan kompatibel /?kelas={classId}&nis={nis})
  useEffect(() => {
    if (isPortalGloballyUnpublished) {
      if (verifiedStudent) setVerifiedStudent(null);
      return;
    }
    if (autoHandledParams) return;
    const paramNis = searchParams.get('nis')?.trim();
    if (!paramNis) return;

    const paramKelas = searchParams.get('kelas')?.trim();
    const matched = students.find(
      (s) =>
        s.nis.trim() === paramNis &&
        s.active_status === 'AKTIF' &&
        (!paramKelas || s.class_id === paramKelas)
    );

    if (matched) {
      setSelectedClassId(matched.class_id);
      setSelectedStudentId(matched.id);
      setNisInput(paramNis);
      setVerifiedStudent(matched);
      setFormError(null);
      setAutoHandledParams(true);
    } else if (!loading) {
      if (paramKelas) setSelectedClassId(paramKelas);
      setNisInput(paramNis);
      triggerFormError(
        'Tautan rapor tidak cocok dengan data santri aktif. Silakan periksa NIS Anda.'
      );
      setAutoHandledParams(true);
    }
  }, [loading, autoHandledParams, searchParams, students, isPortalGloballyUnpublished, verifiedStudent]);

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

    const candidate = classActiveStudents.find((s) => s.id === selectedStudentId);
    if (!skipNisCheck) {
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
    } else if (!candidate) {
      triggerFormError('Data santri tidak ditemukan di kelas yang dipilih.');
      return;
    }

    clearFailedAttempts('portal_nis');
    setVerifiedStudent(candidate);
    setSearchParams({ nis: candidate.nis }, { replace: true });
  };

  const handleReset = () => {
    setVerifiedStudent(null);
    setNisInput('');
    setFormError(null);
    setSearchParams({}, { replace: true });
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

  useEffect(() => {
    const container = portalContainerRef.current;
    const sheets = portalSheetsRef.current;
    if (!container || !sheets || !verifiedStudent) return;

    const paperPx = selectedPaperSize === 'F4' ? 813 : 794;
    const updateMetrics = () => {
      const style = window.getComputedStyle(container);
      const padX =
        (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const availWidth = Math.max(240, container.clientWidth - padX);
      setFitScale(Math.min(1, availWidth / paperPx));
      setSheetsHeight(sheets.scrollHeight);
    };

    updateMetrics();
    const ro = new ResizeObserver(updateMetrics);
    ro.observe(container);
    ro.observe(sheets);
    window.addEventListener('resize', updateMetrics);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateMetrics);
    };
  }, [verifiedStudent, selectedPaperSize, layoutSettings, verifiedRecord]);

  const statusCode = verifiedRecord?.release_status_code ?? 'TERBIT';
  const statusMaster =
    INDIVIDUAL_RELEASE_STATUSES.find((m) => m.code === statusCode) ??
    reportStatusMasters.find((m) => m.code === statusCode) ??
    INDIVIDUAL_RELEASE_STATUSES[0];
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

  const handleDownloadPdf = async () => {
    if (!verifiedStudent || !portalSheetsRef.current || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const safeName = verifiedStudent.full_name
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .trim()
        .replace(/\s+/g, '_');
      await exportReportSheetsToPdf(
        portalSheetsRef.current,
        `Rapor_${verifiedStudent.nis}_${safeName}.pdf`,
        { paperSize: selectedPaperSize }
      );
    } catch {
      triggerFormError('Gagal membuat file PDF. Silakan coba lagi.');
    } finally {
      setDownloadingPdf(false);
    }
  };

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
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:py-10 no-print">
        {/* Top Bar 1 Kotak: Logo Aplikasi + RapDig di kiri, Login Admin di kanan */}
        <div
          className={`mx-auto mb-5 eco-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 ${
            verifiedStudent ? 'w-full' : 'max-w-xl'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/favicon.svg"
              alt="Logo RapDig MyWhi"
              className="w-9 h-9 rounded-lg object-contain shrink-0"
            />
            <p className="font-extrabold text-lg sm:text-xl text-[#0f4624] tracking-tight truncate">
              RapDig MyWhi
            </p>
          </div>

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-200 text-xs sm:text-sm font-semibold transition-colors shrink-0"
          >
            <ShieldCheck className="w-4 h-4 text-whi-primary" />
            <span>Login</span>
          </Link>
        </div>

        {/* Loading awal portal atau deep-link (?nis=...) sebelum appSettings/data selesai dimuat */}
        {!verifiedStudent &&
        ((Boolean(searchParams.get('nis')?.trim()) && loading && !autoHandledParams) ||
          (loading && !appSettings)) ? (
          <div className="max-w-xl mx-auto eco-modal rounded-2xl p-8 text-center space-y-3 animate-fade-up">
            <div className="w-10 h-10 mx-auto rounded-full border-4 border-emerald-200 border-t-whi-primary animate-spin" />
            <p className="text-sm font-bold text-[#0f4624]">
              {searchParams.get('nis')?.trim()
                ? 'Membuka Rapor Santri...'
                : 'Memuat Portal Rapor Digital...'}
            </p>
            {searchParams.get('nis')?.trim() && (
              <p className="text-xs text-slate-500 font-mono">
                NIS: {searchParams.get('nis')?.trim()}
              </p>
            )}
          </div>
        ) : null}

        {/* Kartu Form Verifikasi 3 Langkah */}
        {!verifiedStudent &&
          !(Boolean(searchParams.get('nis')?.trim()) && loading && !autoHandledParams) &&
          !(loading && !appSettings) && (
          <div className="max-w-xl mx-auto eco-modal rounded-2xl p-6 sm:p-8 animate-fade-up">
            <div className="flex flex-col items-center text-center gap-3.5 mb-6 pb-5 border-b border-[#d5e8d8]">
              <img
                src={logoDataUrl || '/logo-lembaga.png'}
                alt="Logo Lembaga"
                style={{
                  width: `${Math.max(104, (appSettings?.logo_size_px ?? 85) + 19)}px`,
                  height: `${Math.max(104, (appSettings?.logo_size_px ?? 85) + 19)}px`,
                }}
                className="object-contain shrink-0"
              />
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0f2617]">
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
                      <div className="mt-2 space-y-0.5">
                        <p className="text-lg sm:text-xl font-extrabold tracking-wide text-[#115e2d] uppercase">
                          {firstLine}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4d6a55] font-semibold uppercase">
                          {secondLine}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <p className="text-sm sm:text-base text-[#4d6a55] mt-1 font-semibold uppercase">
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

            {/* Pilihan 2 Metode Cek Rapor atau Status Tidak Tayang Global */}
            {isPortalGloballyUnpublished ? (
              <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-amber-50/60 p-5 sm:p-6 text-center space-y-3 shadow-xs">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold uppercase tracking-wider">
                  <Clock className="w-3.5 h-3.5 text-amber-700" />
                  <span>Status Rapor: Tidak Tayang</span>
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  {portalUnpublishedTitle}
                </h2>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                  {portalUnpublishedMessage}
                </p>

                {portalUnpublishedNote && (
                  <div className="rounded-xl bg-white border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 font-medium">
                    {portalUnpublishedNote}
                  </div>
                )}
              </div>
            ) : (
              <>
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

                {!skipNisCheck && (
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
                )}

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
              </>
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs sm:text-sm font-semibold shadow-xs"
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
          <div key={verifiedStudent.id} className="space-y-3 animate-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-xl border border-emerald-200 p-4 shadow-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 text-sm sm:text-base leading-snug break-words">
                  {verifiedStudent.full_name}
                </p>
                <p className="font-mono text-xs font-semibold text-whi-primary mt-0.5">
                  NIS: {verifiedStudent.nis}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isPublished && (
                  <>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={downloadingPdf}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark disabled:opacity-60 text-white text-xs sm:text-sm font-semibold"
                    >
                      <Download className="w-4 h-4" />
                      <span>{downloadingPdf ? 'Mengunduh...' : 'Unduh'}</span>
                    </button>

                    {(layoutSettings?.show_class_ledger_in_portal ?? true) && (
                      <button
                        type="button"
                        onClick={() => setLedgerOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-whi-soft hover:bg-emerald-100 text-whi-dark border border-emerald-300 text-xs sm:text-sm font-semibold"
                      >
                        <Award className="w-4 h-4" />
                        <span>Leger Kelas</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setCorrectionError(null);
                        setCorrectionOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs sm:text-sm font-semibold"
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                      <span>Ajukan Perbaikan Data</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Cek Lain</span>
                </button>
              </div>
            </div>

            {correctionFeedback && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{correctionFeedback}</span>
              </div>
            )}

            {isPublished ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-emerald-100 px-3 py-2 shadow-2xs">
                  <select
                    value={selectedPaperSize}
                    onChange={(e) => setSelectedPaperSize(e.target.value as PaperSize)}
                    aria-label="Pilih Ukuran Kertas PDF"
                    className="rounded-lg border border-emerald-200 bg-whi-soft/40 px-2.5 py-1.5 text-xs font-semibold text-whi-dark"
                  >
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="F4">F4 (215 × 330 mm)</option>
                  </select>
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

                <div
                  ref={portalContainerRef}
                  className="overflow-x-auto rounded-2xl bg-slate-100 border border-emerald-100 p-2.5 sm:p-6 shadow-inner"
                >
                  {(() => {
                    const paperWidthPx = selectedPaperSize === 'F4' ? 813 : 794;
                    const effectiveScale = fitScale * (portalZoomPct / 100);
                    return (
                      <div
                        className="mx-auto overflow-hidden"
                        style={{
                          width: `${Math.round(paperWidthPx * effectiveScale)}px`,
                          height: sheetsHeight > 0 ? `${Math.ceil(sheetsHeight * effectiveScale)}px` : 'auto',
                        }}
                      >
                        <div
                          ref={portalSheetsRef}
                          className={`space-y-6 ${getReportStyleClasses(layoutSettings)}`}
                          style={{
                            width: selectedPaperSize === 'F4' ? '215mm' : '210mm',
                            minWidth: selectedPaperSize === 'F4' ? '215mm' : '210mm',
                            transform: `scale(${effectiveScale})`,
                            transformOrigin: 'top left',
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
                    );
                  })()}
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
              /* Status != TERBIT: Nilai & PDF dikunci dengan ikon & desain spesifik per status */
              (() => {
                const statusVisual = getReportStatusVisual(statusCode, false);
                return (
                  <div
                    className={`max-w-xl mx-auto bg-white rounded-2xl border-2 ${statusVisual.cardBorderClass} p-6 sm:p-8 text-center shadow-xs space-y-4`}
                  >
                    <div
                      className={`w-14 h-14 rounded-2xl ${statusVisual.iconBoxClass} flex items-center justify-center mx-auto`}
                    >
                      {statusVisual.renderIcon('w-7 h-7')}
                    </div>
                    <div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold mb-2 ${statusVisual.badgeClass}`}
                      >
                        {statusVisual.renderIcon('w-3.5 h-3.5')}
                        <span>Rapor Belum Dapat Ditampilkan</span>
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
                      <div
                        className={`border rounded-xl p-4 text-xs sm:text-sm text-left ${statusVisual.actionBoxClass}`}
                      >
                        <p className="font-bold mb-1">Arahan Tindak Lanjut:</p>
                        <p>{statusMaster.action_instruction}</p>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {footerPlacement === 'BELOW_CARD' && (
          <footer
            className={`mt-8 sm:mt-10 pb-[env(safe-area-inset-bottom)] px-4 text-center text-[11px] w-full flex justify-center no-print ${showCustomBg && bgDataUrl ? 'text-white/90 drop-shadow-xs' : 'text-slate-600'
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
          className={`pt-6 pb-[calc(0.75rem+env(safe-area-inset-bottom))] px-4 text-center text-[11px] w-full flex justify-center no-print ${showCustomBg && bgDataUrl ? 'text-white/90 drop-shadow-xs' : 'text-slate-600'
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

      {/* Modal Pengajuan Perbaikan Data */}
      {verifiedStudent && activePeriod && (
        <EcoModal
          open={correctionOpen}
          onClose={() => {
            if (!correctionSubmitting) setCorrectionOpen(false);
          }}
          title="Ajukan Perbaikan Data Rapor"
          subtitle={`${verifiedStudent.full_name} • NIS ${verifiedStudent.nis}`}
          maxWidthClass="max-w-lg"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCorrectionError(null);
              if (!correctionText.trim()) {
                setCorrectionError('Mohon isi rincian data yang ingin diajukan perbaikannya.');
                return;
              }
              setCorrectionSubmitting(true);
              try {
                await dataRepository.create('approval_requests', {
                  request_type: 'PARENT_DATA_CORRECTION',
                  status: 'PENDING',
                  requested_by_user_id: `portal:${verifiedStudent.id}`,
                  requested_by_name:
                    correctionRequester.trim() || `Wali ${verifiedStudent.full_name}`,
                  class_id: verifiedStudent.class_id,
                  student_id: verifiedStudent.id,
                  subject_id: null,
                  period_id: activePeriod.id,
                  title: `Perbaikan Data: ${verifiedStudent.full_name} (${verifiedStudent.nis})`,
                  description: correctionText.trim(),
                  payload_json: JSON.stringify({
                    studentId: verifiedStudent.id,
                    studentName: verifiedStudent.full_name,
                    nis: verifiedStudent.nis,
                    requesterName: correctionRequester.trim() || null,
                    requesterWa: correctionWa.trim() || null,
                    requestedChanges: correctionText.trim(),
                  }),
                  reviewed_by_user_id: null,
                  reviewed_by_name: null,
                  reviewed_at: null,
                  review_note: null,
                });
                setCorrectionText('');
                setCorrectionRequester('');
                setCorrectionWa('');
                setCorrectionOpen(false);
                setCorrectionFeedback(
                  'Pengajuan perbaikan data berhasil dikirim dan menunggu persetujuan Superadmin.'
                );
                await refresh();
              } catch (err) {
                setCorrectionError(
                  err instanceof Error ? err.message : 'Gagal mengirim pengajuan perbaikan data.'
                );
              } finally {
                setCorrectionSubmitting(false);
              }
            }}
            className="space-y-4"
          >
            {correctionError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {correctionError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pengaju / Wali Santri
                </label>
                <input
                  type="text"
                  value={correctionRequester}
                  onChange={(e) => setCorrectionRequester(e.target.value)}
                  placeholder="Contoh: Bpk. Ahmad (Wali)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. WhatsApp (Opsional)
                </label>
                <input
                  type="text"
                  value={correctionWa}
                  onChange={(e) => setCorrectionWa(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rincian Data yang Diajukan Perbaikan *
              </label>
              <textarea
                rows={4}
                required
                value={correctionText}
                onChange={(e) => setCorrectionText(e.target.value)}
                placeholder="Tuliskan secara manual bagian data atau nilai yang perlu diperbaiki (misal: Nama lengkap seharusnya ..., Tanggal lahir seharusnya ..., Nilai Mapel ...)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={correctionSubmitting}
                onClick={() => setCorrectionOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={correctionSubmitting}
                className="px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-60"
              >
                {correctionSubmitting ? 'Mengirim...' : 'Kirim Pengajuan'}
              </button>
            </div>
          </form>
        </EcoModal>
      )}
    </div>
  );
};
