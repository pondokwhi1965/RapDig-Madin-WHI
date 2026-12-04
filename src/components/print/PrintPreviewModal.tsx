import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Printer, X, ZoomIn, ZoomOut } from 'lucide-react';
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
  const [zoomPct, setZoomPct] = useState<number>(100);
  if (!open) return null;

  const paperSize = layoutSettings?.paper_size ?? 'A4';
  const marginMm = layoutSettings?.print_margin_mm ?? 12;
  const pageSizeCss = paperSize === 'F4' ? '215mm 330mm' : 'A4 portrait';
  const paperWidthMm = paperSize === 'F4' ? 215 : 210;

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

  const content = (
    <div className="fixed inset-0 z-[100] bg-slate-900/85 backdrop-blur-xs overflow-y-auto print-only-container animate-fade-up">
      {/* Aturan @page dinamis */}
      <style>{`@media print { @page { size: ${pageSizeCss}; margin: ${marginMm}mm; } }`}</style>

      {/* Toolbar (sembunyi saat print) */}
      <div className="no-print sticky top-0 z-20 bg-gradient-to-r from-[#0a361a] via-[#0f4624] to-[#00632a] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-[#a6f94b]" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm truncate">
              Pratinjau Cetak / Unduh PDF ({targetStudents.length} Santri)
            </p>
            <p className="text-[11px] sm:text-xs text-emerald-100/90 truncate">
              Kertas: <strong>{paperSize}</strong> ({paperWidthMm} mm) • Margin: <strong>{marginMm} mm</strong> • Pilih &ldquo;Save as PDF&rdquo; untuk unduh PDF
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:inline-flex items-center gap-1 bg-white/10 border border-white/15 rounded-xl px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setZoomPct((z) => Math.max(70, z - 10))}
              className="p-1 rounded hover:bg-white/15"
              title="Perkecil"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono font-semibold w-11 text-center">{zoomPct}%</span>
            <button
              type="button"
              onClick={() => setZoomPct((z) => Math.min(130, z + 10))}
              className="p-1 rounded hover:bg-white/15"
              title="Perbesar"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#84d325] hover:bg-[#a6f94b] text-[#0f2000] text-xs sm:text-sm font-bold shadow-xs"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15"
            aria-label="Tutup pratinjau cetak"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Tutup</span>
          </button>
        </div>
      </div>

      {/* Konten Halaman Cetak */}
      <div className="mx-auto p-4 sm:p-8 flex flex-col items-center gap-8 print-only-container">
        <div
          className="w-full max-w-[215mm] space-y-8 origin-top transition-transform duration-150 print:transform-none print:max-w-none print:space-y-0"
          style={zoomPct !== 100 ? { transform: `scale(${zoomPct / 100})` } : undefined}
        >
        {targetStudents.map((student, sIdx) => {
          const cls = classMap.get(student.class_id) ?? null;
          const classSubjects = subjects.filter((s) => s.class_id === student.class_id);

          return (
            <React.Fragment key={student.id}>
              {targetStudents.length > 1 && (
                <div className="no-print flex items-center justify-between px-3 py-1.5 rounded-lg bg-white/10 text-emerald-100 text-xs font-semibold">
                  <span>
                    {sIdx + 1}. {student.full_name} ({student.nis})
                  </span>
                  <span>{cls?.name ?? ''}</span>
                </div>
              )}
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
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
};
