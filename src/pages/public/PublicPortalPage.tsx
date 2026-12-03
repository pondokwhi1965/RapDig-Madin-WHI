import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  BookOpenCheck,
  Lock,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { PublicHeader } from '../../components/layout/PublicHeader';
import { PrintTranscript } from '../../components/print/PrintTranscript';
import { PrintPreviewModal } from '../../components/print/PrintPreviewModal';
import { ClassLedgerModal } from '../../components/shared/ClassLedgerModal';
import { useAppData } from '../../context/AppDataContext';
import type { Student } from '../../types';
import { isValidNis } from '../../utils/validators';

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
    kopDataUrl,
    logoDataUrl,
    footerDataUrl,
  } = useAppData();

  const activeClasses = useMemo(() => classes.filter((c) => c.is_active), [classes]);

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [nisInput, setNisInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [verifiedStudent, setVerifiedStudent] = useState<Student | null>(null);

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
        setFormError(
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
    setFormError(null);
    setVerifiedStudent(null);

    if (!selectedClassId) {
      setFormError('Silakan pilih kelas terlebih dahulu.');
      return;
    }
    if (!selectedStudentId) {
      setFormError('Silakan pilih nama santri.');
      return;
    }
    const cleanNis = nisInput.trim();
    if (!isValidNis(cleanNis)) {
      setFormError('NIS wajib diisi tepat 8 digit angka.');
      return;
    }

    const candidate = classActiveStudents.find((s) => s.id === selectedStudentId);
    if (!candidate || candidate.nis !== cleanNis) {
      setFormError('NIS 8 digit tidak sesuai dengan santri yang dipilih. Silakan periksa kembali.');
      return;
    }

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

  const isPublished = statusMaster ? statusMaster.is_published : statusCode === 'TERBIT';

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
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#f6fbf6] via-[#f0f5f0] to-[#e8f4e8]">
      <div className="no-print">
        <PublicHeader />
      </div>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 no-print">
        {/* Kartu Form Verifikasi 3 Langkah */}
        {!verifiedStudent && (
          <div className="max-w-xl mx-auto eco-modal rounded-2xl p-6 sm:p-8 animate-fade-up">
            <div className="flex flex-col items-center text-center gap-3 mb-6 pb-5 border-b border-[#d5e8d8]">
              {logoDataUrl ? (
                <img
                  src={logoDataUrl}
                  alt="Logo"
                  className="w-14 h-14 rounded-2xl object-contain bg-[#e8f4e8] p-1.5 border border-[#d5e8d8] shrink-0 shadow-2xs"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#1b7e3c] to-[#0f4624] text-white flex items-center justify-center shadow-sm shrink-0">
                  <BookOpenCheck className="w-7 h-7" />
                </div>
              )}
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#0f2617]">
                  Cek Rapor Digital
                </h1>
                <p className="text-xs sm:text-sm text-[#4d6a55] mt-1 font-medium uppercase">
                  {(institution?.school_name ?? 'MADRASAH DINIYAH PP. WAHYU HIDAYATUL ISLAM').replace(
                    /PONDOK PESANTREN/gi,
                    'PP.'
                  )}
                </p>
              </div>
            </div>

            {activePeriod && (
              <div className="bg-whi-soft border border-emerald-200 rounded-xl px-4 py-2.5 mb-5 text-xs text-whi-dark font-medium">
                Periode Aktif: <strong>TP {activePeriod.academic_year}</strong> —{' '}
                <strong>Semester {activePeriod.semester}</strong>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2 mb-4">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  3. Masukkan NIS (8 Digit Angka) *
                </label>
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
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-sm font-semibold transition-colors shadow-xs"
              >
                <Search className="w-4 h-4" />
                <span>Tampilkan Rapor</span>
              </button>
            </form>
          </div>
        )}

        {/* Hasil Verifikasi Santri */}
        {verifiedStudent && activePeriod && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-emerald-100 p-4 shadow-xs">
              <div>
                <p className="text-xs text-slate-500">Santri Terverifikasi:</p>
                <p className="font-bold text-slate-900">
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
      </main>

      <footer className="py-5 px-4 text-center text-xs text-slate-500 border-t border-emerald-100 bg-white no-print">
        <p className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-whi-primary" />
          <span>{institution?.footer_signature_text}</span>
        </p>
      </footer>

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
