import React from 'react';
import { Printer, X } from 'lucide-react';
import type {
  AcademicPeriod,
  ClassRoom,
  Institution,
  LayoutSettings,
  QrSigner,
  Student,
  StudentReportRecord,
  Subject,
  SubjectGrade,
} from '../../types';
import { PrintCover } from './PrintCover';
import { PrintIdentity } from './PrintIdentity';
import { PrintTranscript } from './PrintTranscript';

export type PrintPackageMode =
  | 'COVER_ONLY'
  | 'IDENTITY_ONLY'
  | 'COVER_AND_IDENTITY'
  | 'TRANSCRIPT_FROM_S1'
  | 'FULL_BOOK';

interface PrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  packageMode: PrintPackageMode;
  targetStudents: Student[];
  classes: ClassRoom[];
  periodsToPrint: AcademicPeriod[]; // sudah diurutkan mulai Semester 1
  subjects: Subject[];
  subjectGrades: SubjectGrade[];
  reportRecords: StudentReportRecord[];
  institution: Institution | null;
  layoutSettings: LayoutSettings | null;
  qrSigners: QrSigner[];
  kopDataUrl: string | null;
  logoDataUrl: string | null;
  footerDataUrl: string | null;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  open,
  onClose,
  packageMode,
  targetStudents,
  classes,
  periodsToPrint,
  subjects,
  subjectGrades,
  reportRecords,
  institution,
  layoutSettings,
  qrSigners,
  kopDataUrl,
  logoDataUrl,
  footerDataUrl,
}) => {
  if (!open) return null;

  const paperSize = layoutSettings?.paper_size ?? 'A4';
  const marginMm = layoutSettings?.print_margin_mm ?? 12;
  const pageSizeCss = paperSize === 'F4' ? '215mm 330mm' : 'A4 portrait';

  const includeCover =
    packageMode === 'COVER_ONLY' ||
    packageMode === 'COVER_AND_IDENTITY' ||
    packageMode === 'FULL_BOOK';
  const includeIdentity =
    packageMode === 'IDENTITY_ONLY' ||
    packageMode === 'COVER_AND_IDENTITY' ||
    packageMode === 'FULL_BOOK';
  const includeTranscript =
    packageMode === 'TRANSCRIPT_FROM_S1' || packageMode === 'FULL_BOOK';

  const classMap = new Map(classes.map((c) => [c.id, c]));

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/75 overflow-y-auto print-only-container">
      {/* Aturan @page dinamis */}
      <style>{`@media print { @page { size: ${pageSizeCss}; margin: ${marginMm}mm; } }`}</style>

      {/* Toolbar (sembunyi saat print) */}
      <div className="no-print sticky top-0 z-10 bg-whi-dark text-white px-4 py-3 flex items-center justify-between gap-3 shadow-md">
        <div>
          <p className="font-bold text-sm">
            Pratinjau Cetak / Unduh PDF ({targetStudents.length} Santri)
          </p>
          <p className="text-xs text-emerald-200">
            Kertas: {paperSize} • Margin: {marginMm} mm • Gunakan "Save as PDF" di dialog cetak untuk mengunduh PDF.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-whi-primary hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 text-white"
            aria-label="Tutup pratinjau cetak"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Konten Halaman Cetak */}
      <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-8 print-only-container">
        {targetStudents.map((student) => {
          const cls = classMap.get(student.class_id) ?? null;
          const classSubjects = subjects.filter((s) => s.class_id === student.class_id);

          return (
            <React.Fragment key={student.id}>
              {includeCover && (
                <PrintCover
                  student={student}
                  institution={institution}
                  layoutSettings={layoutSettings}
                  logoDataUrl={logoDataUrl}
                  footerDataUrl={footerDataUrl}
                />
              )}

              {includeIdentity && (
                <PrintIdentity
                  student={student}
                  classRoom={cls}
                  institution={institution}
                  layoutSettings={layoutSettings}
                  qrSigners={qrSigners}
                  kopDataUrl={kopDataUrl}
                  logoDataUrl={logoDataUrl}
                  footerDataUrl={footerDataUrl}
                />
              )}

              {includeTranscript &&
                periodsToPrint.map((period) => {
                  const rec =
                    reportRecords.find(
                      (r) => r.period_id === period.id && r.student_id === student.id
                    ) ?? null;

                  return (
                    <PrintTranscript
                      key={`${student.id}-${period.id}`}
                      student={student}
                      classRoom={cls}
                      period={period}
                      subjects={classSubjects}
                      grades={subjectGrades}
                      record={rec}
                      institution={institution}
                      layoutSettings={layoutSettings}
                      qrSigners={qrSigners}
                      kopDataUrl={kopDataUrl}
                      logoDataUrl={logoDataUrl}
                      footerDataUrl={footerDataUrl}
                    />
                  );
                })}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
