import React from 'react';
import { DEFAULT_EXAM_COMPONENTS, DEFAULT_TARGET_ASPECTS_CONFIG } from '../../constants';
import { resolveTextStyle, toCssTextStyle } from '../../constants/reportTypography';
import { useAppData } from '../../context/AppDataContext';
import type {
  AcademicPeriod,
  ClassRoom,
  ExamSettings,
  Institution,
  LayoutSettings,
  QrSigner,
  Student,
  StudentReportRecord,
  Subject,
  SubjectGrade,
} from '../../types';
import { formatSubjectDisplayName, syncGradesWithExamRules } from '../../utils/gradeCalculator';
import { QrSignerBlock } from './QrSignerBlock';
import { ReportFooterBlock } from './ReportFooterBlock';

interface PrintTranscriptProps {
  student: Student;
  classRoom: ClassRoom | null;
  period: AcademicPeriod;
  subjects: Subject[];
  grades: SubjectGrade[];
  record: StudentReportRecord | null;
  institution: Institution | null;
  layoutSettings: LayoutSettings | null;
  qrSigners: QrSigner[];
  kopDataUrl: string | null;
  logoDataUrl: string | null;
  footerDataUrl: string | null;
  examSettings?: ExamSettings | null;
  isPortalView?: boolean;
}

export const PrintTranscript: React.FC<PrintTranscriptProps> = ({
  student,
  classRoom,
  period,
  subjects,
  grades,
  record,
  institution,
  layoutSettings,
  qrSigners,
  kopDataUrl,
  logoDataUrl,
  footerDataUrl,
  examSettings: propExamSettings,
  isPortalView = false,
}) => {
  const { allExamSettings, examSettings: contextExamSettings } = useAppData();
  const effectiveExamSettings =
    propExamSettings ??
    allExamSettings.find((e) => e.period_id === period.id) ??
    contextExamSettings;
  const showComponentBreakdown = effectiveExamSettings?.show_components_in_transcript ?? true;
  const redThreshold =
    effectiveExamSettings?.red_score_threshold === null
      ? null
      : (effectiveExamSettings?.red_score_threshold ?? 50);
  const activeExamComponents = showComponentBreakdown
    ? [...(effectiveExamSettings?.components ?? DEFAULT_EXAM_COMPONENTS)]
        .filter((c) => c.active)
        .sort((a, b) => a.sort_order - b.sort_order)
    : [];

  const orderedSubjects = [...subjects]
    .filter((s) => s.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);

  const syncedStudentGrades = syncGradesWithExamRules(
    grades.filter((g) => g.period_id === period.id && g.student_id === student.id),
    effectiveExamSettings,
    record ? [record] : []
  );

  const gradeBySubject = new Map<string, SubjectGrade>();
  for (const g of syncedStudentGrades) {
    gradeBySubject.set(g.subject_id, g);
  }

  const isUncollectedCardGlobal = record?.exam_card_taken !== true;
  const uncollectedHiddenList = effectiveExamSettings?.uncollected_card_hidden_components ?? [];
  const hideAllUncollectedGlobal = isUncollectedCardGlobal && uncollectedHiddenList.includes('ALL');
  const allComponentsForVisibility = [
    ...(effectiveExamSettings?.components ?? DEFAULT_EXAM_COMPONENTS),
  ].filter((c) => c.active);

  const isSubjectFinalHidden = (g: SubjectGrade | undefined): boolean => {
    if (hideAllUncollectedGlobal) return true;
    if (!g || allComponentsForVisibility.length === 0) return false;
    return allComponentsForVisibility.every((comp) => {
      const hiddenByCard = isUncollectedCardGlobal && uncollectedHiddenList.includes(comp.code);
      const hiddenManually = Boolean(g.hidden_components?.[comp.code]);
      return hiddenByCard || hiddenManually;
    });
  };

  let totalScore = 0;
  let scoredCount = 0;
  let anyFinalHiddenWithDash = false;
  for (const sub of orderedSubjects) {
    const g = gradeBySubject.get(sub.id);
    const hiddenFinal = isSubjectFinalHidden(g);
    if (hiddenFinal) {
      if (effectiveExamSettings?.hidden_score_display === 'ZERO') {
        scoredCount += 1;
      } else {
        anyFinalHiddenWithDash = true;
      }
      continue;
    }
    if (g && typeof g.final_score === 'number') {
      totalScore += g.final_score;
      scoredCount += 1;
    }
  }
  const totalRounded = Math.round(totalScore * 100) / 100;
  const averageRounded =
    orderedSubjects.length > 0
      ? Math.round((totalScore / orderedSubjects.length) * 100) / 100
      : 0;

  const targetAspects = [
    ...(layoutSettings?.target_aspects_config ?? DEFAULT_TARGET_ASPECTS_CONFIG),
  ]
    .filter((a) => a.visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  const transcriptSigners = qrSigners
    .filter((q) => q.is_active && q.show_on_transcript_page)
    .sort((a, b) => a.sort_order - b.sort_order)
    .slice(0, 5);

  const showFooter = isPortalView
    ? (layoutSettings?.footer_placement.portal ?? true)
    : (layoutSettings?.footer_placement.transcript ?? true);
  const typo = layoutSettings?.report_typography;
  const cssOf = (key: Parameters<typeof resolveTextStyle>[1]) =>
    toCssTextStyle(resolveTextStyle(typo, key));

  return (
    <div className="print-page-sheet border border-emerald-200 rounded-xl p-5 sm:p-6 bg-white space-y-3">
      {/* Kop Lembaga */}
      {kopDataUrl ? (
        <div className={layoutSettings?.show_kop_border ? 'border-b-2 border-whi-dark pb-2' : 'pb-0.5'}>
          <img src={kopDataUrl} alt="Kop Lembaga" className="w-full max-h-28 object-contain" />
        </div>
      ) : (
        <div
          className={`flex items-center gap-4 ${
            (layoutSettings?.show_kop_border ?? true) ? 'border-b-2 border-whi-dark pb-2' : 'pb-0.5'
          }`}
        >
          {logoDataUrl && (
            <img src={logoDataUrl} alt="Logo" className="w-16 h-16 object-contain shrink-0" />
          )}
          <div className="text-center flex-1 min-w-0 space-y-0.5">
            <p
              className="text-whi-primary uppercase tracking-wide leading-tight"
              style={cssOf('kop_foundation')}
            >
              {institution?.foundation_name ?? 'YAYASAN WAHYU HIDAYATUL ISLAM'}
            </p>
            <p
              className="text-slate-900 uppercase tracking-tight leading-tight"
              style={cssOf('kop_school')}
            >
              {institution?.school_name ??
                'MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM'}
            </p>
            <p className="text-slate-600 leading-snug" style={cssOf('kop_address')}>
              {institution?.address}
            </p>
          </div>
        </div>
      )}

      {/* Judul Rapor */}
      <div className="text-center space-y-0.5">
        <h2
          className="text-whi-dark uppercase tracking-wider leading-tight"
          style={cssOf('transcript_title')}
        >
          TRANSKRIP NILAI
        </h2>
        <p
          className="text-slate-700 uppercase tracking-wide leading-snug"
          style={cssOf('transcript_subtitle')}
        >
          LAPORAN HASIL CAPAIAN BELAJAR
        </p>
      </div>

      {/* Biodata Ringkas Santri (selalu 2 kolom konsisten mode desktop pada kertas A4) */}
      <div
        className="flex flex-row items-start justify-between gap-y-1.5 gap-x-4 bg-whi-soft/50 border border-emerald-200 rounded-lg p-3"
        style={cssOf('transcript_biodata')}
      >
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start">
            <span className="w-28 shrink-0 font-semibold text-slate-600">Nama Santri</span>
            <span className="mr-2 shrink-0">:</span>
            <span className="font-bold text-slate-900 uppercase whitespace-nowrap">{student.full_name}</span>
          </div>
          <div className="flex items-center">
            <span className="w-28 shrink-0 font-semibold text-slate-600">NIS</span>
            <span className="mr-2 shrink-0">:</span>
            <span className="font-bold text-whi-dark">{student.nis}</span>
          </div>
          <div className="flex items-center">
            <span className="w-28 shrink-0 font-semibold text-slate-600">Jenis Kelamin</span>
            <span className="mr-2 shrink-0">:</span>
            <span className="text-slate-800">
              {student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
            </span>
          </div>
          {(() => {
            if (!effectiveExamSettings?.show_exam_card_in_report) return null;
            const isTaken = Boolean(record?.exam_card_taken);
            const takenMode = effectiveExamSettings.taken_card_report_mode ?? 'SHOW_NUMBER';
            if (isTaken && takenMode === 'HIDE_STATUS') return null;
            return (
              <div className="flex items-center">
                <span className="w-28 shrink-0 font-semibold text-slate-600">
                  {isTaken && record?.exam_card_number ? 'Nomor Ujian' : 'Kartu Ujian'}
                </span>
                <span className="mr-2 shrink-0">:</span>
                <span
                  className={`font-semibold ${
                    isTaken ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {isTaken
                    ? record?.exam_card_number || 'Sudah Mengambil Kartu Ujian'
                    : 'Belum Mengambil Kartu Ujian'}
                </span>
              </div>
            );
          })()}
        </div>

        <div className="w-auto shrink-0 space-y-1">
          <div className="flex items-center">
            <span className="w-28 shrink-0 font-semibold text-slate-600">Kelas</span>
            <span className="mr-2 shrink-0">:</span>
            <span className="font-bold text-slate-900 whitespace-nowrap">{classRoom?.name ?? '—'}</span>
          </div>
          <div className="flex items-center">
            <span className="w-28 shrink-0 font-semibold text-slate-600">Semester</span>
            <span className="mr-2 shrink-0">:</span>
            <span className="font-semibold text-slate-800 whitespace-nowrap">
              Semester {period.semester} ({period.semester === '1' ? 'Ganjil' : 'Genap'})
            </span>
          </div>
          <div className="flex items-center">
            <span className="w-28 shrink-0 font-semibold text-slate-600">Tahun Pelajaran</span>
            <span className="mr-2 shrink-0">:</span>
            <span className="font-semibold text-slate-800">{period.academic_year}</span>
          </div>
        </div>
      </div>

      {/* A. Tabel Nilai Hasil Ujian */}
      <div>
        <h3
          className="uppercase tracking-wider text-whi-dark mb-1.5"
          style={cssOf('transcript_section_title')}
        >
          A. Nilai Hasil Ujian
        </h3>
        <div className="border border-slate-300 rounded-lg overflow-hidden">
          <table className="w-full text-left" style={cssOf('transcript_table_body')}>
            <thead className="bg-whi-dark text-white uppercase" style={cssOf('transcript_table_header')}>
              <tr>
                <th className="py-2 px-3 w-10 text-center">No</th>
                <th className="py-2 px-3">Mata Pelajaran / Kitab</th>
                {activeExamComponents.map((comp) => (
                  <th key={comp.code} className="py-2 px-2 w-16 text-center">
                    {comp.label.replace(/kitabah?/gi, 'Katabah')}
                  </th>
                ))}
                <th className="py-2 px-3 w-20 text-center">Nilai</th>
                <th className="py-2 px-3 w-20 text-center">Predikat</th>
                <th className="py-2 px-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {orderedSubjects.length === 0 ? (
                <tr>
                  <td colSpan={5 + activeExamComponents.length} className="py-4 text-center text-slate-500">
                    Belum ada mata pelajaran aktif.
                  </td>
                </tr>
              ) : (
                orderedSubjects.map((sub, idx) => {
                  const g = gradeBySubject.get(sub.id);
                  return (
                    <tr key={sub.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="py-2 px-3 text-center text-slate-600">{idx + 1}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {formatSubjectDisplayName(sub, effectiveExamSettings?.subject_display_mode)}
                      </td>
                      {activeExamComponents.map((comp) => {
                        const val = g?.component_scores?.[comp.code];
                        const isUncollectedCard = record?.exam_card_taken !== true;
                        const uncollectedHidden = isUncollectedCard
                          ? (effectiveExamSettings?.uncollected_card_hidden_components ?? [])
                          : [];
                        const hideAllUncollected = uncollectedHidden.includes('ALL');
                        const isHiddenByCard =
                          hideAllUncollected || uncollectedHidden.includes(comp.code);
                        const isHiddenByManual = Boolean(g?.hidden_components?.[comp.code]);
                        const isHiddenComp = isHiddenByCard || isHiddenByManual;
                        const hiddenColorClass =
                          effectiveExamSettings?.hidden_score_color === 'RED'
                            ? 'text-rose-600 font-bold'
                            : 'text-slate-400';
                        const hiddenDisplayText =
                          effectiveExamSettings?.hidden_score_display === 'ZERO' ? '0' : '-';
                        const isRedVal =
                          !isHiddenComp &&
                          typeof val === 'number' &&
                          redThreshold !== null &&
                          val < redThreshold;
                        return (
                          <td
                            key={comp.code}
                            className={`py-2 px-2 text-center font-medium ${
                              isHiddenComp
                                ? hiddenColorClass
                                : isRedVal
                                  ? 'text-rose-600 font-bold'
                                  : 'text-slate-700'
                            }`}
                          >
                            {isHiddenComp ? hiddenDisplayText : typeof val === 'number' ? val : '—'}
                          </td>
                        );
                      })}
                      {(() => {
                        const hideSubjectFinal = isSubjectFinalHidden(g);
                        const hiddenColorClass =
                          effectiveExamSettings?.hidden_score_color === 'RED'
                            ? 'text-rose-600 font-bold'
                            : 'text-slate-400';
                        const hiddenDisplayText =
                          effectiveExamSettings?.hidden_score_display === 'ZERO' ? '0' : '-';
                        return (
                          <>
                            <td
                              className={`py-2 px-3 text-center font-bold ${
                                hideSubjectFinal
                                  ? hiddenColorClass
                                  : typeof g?.final_score === 'number' &&
                                      redThreshold !== null &&
                                      g.final_score < redThreshold
                                    ? 'text-rose-600'
                                    : 'text-slate-900'
                              }`}
                            >
                              {hideSubjectFinal
                                ? hiddenDisplayText
                                : g?.final_score !== null && g?.final_score !== undefined
                                  ? g.final_score
                                  : '—'}
                            </td>
                            <td className="py-2 px-3 text-center font-bold text-whi-primary">
                              {hideSubjectFinal ? '—' : (g?.predicate ?? '—')}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {hideSubjectFinal ? '—' : (g?.description ?? '—')}
                            </td>
                          </>
                        );
                      })()}
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot className="bg-whi-soft border-t-2 border-whi-dark/30 font-bold text-xs sm:text-sm">
              <tr>
                <td colSpan={2 + activeExamComponents.length} className="py-2 px-3 text-right text-whi-dark">
                  Total Jumlah Nilai
                </td>
                <td className="py-2 px-3 text-center text-whi-dark">
                  {anyFinalHiddenWithDash && scoredCount === 0
                    ? '-'
                    : scoredCount > 0
                      ? totalRounded
                      : '—'}
                </td>
                <td colSpan={2} className="py-2 px-3 text-xs font-medium text-slate-600">
                  ({scoredCount} dari {orderedSubjects.length} mapel terisi)
                </td>
              </tr>
              <tr>
                <td colSpan={2 + activeExamComponents.length} className="py-2 px-3 text-right text-whi-dark">
                  Rata-Rata Nilai
                </td>
                <td className="py-2 px-3 text-center text-whi-primary">
                  {anyFinalHiddenWithDash && scoredCount === 0
                    ? '-'
                    : scoredCount > 0
                      ? averageRounded
                      : '—'}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* B. Aspek Nilai Target */}
      <div className="break-inside-avoid">
        <h3
          className="uppercase tracking-wider text-whi-dark mb-1.5"
          style={cssOf('transcript_section_title')}
        >
          B. Aspek Nilai Target
        </h3>
        <div className="border border-slate-300 rounded-lg overflow-hidden">
          <table className="w-full" style={cssOf('transcript_table_body')}>
            <tbody className="divide-y divide-slate-200">
              {targetAspects.map((aspect) => {
                if (aspect.key === 'tashihul_qur_an') {
                  const score =
                    record?.target_tashih_score?.trim() ||
                    record?.custom_target_values?.['tashihul_qur_an']?.trim() ||
                    '';
                  const note = record?.target_tashih_note?.trim() || '';
                  return (
                    <tr key={aspect.key}>
                      <td className="py-2 px-3 w-56 font-semibold bg-slate-50 text-slate-700">
                        {aspect.label}
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        <div className="inline-flex flex-wrap items-baseline gap-x-6 gap-y-0.5">
                          <span className="font-bold">{score || '—'}</span>
                          {note && <span className="text-slate-600">{note}</span>}
                        </div>
                      </td>
                    </tr>
                  );
                }

                if (aspect.key === 'kitab') {
                  return (
                    <tr key={aspect.key}>
                      <td className="py-2 px-3 w-56 font-semibold bg-slate-50 text-slate-700">
                        {aspect.label}
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        <div className="inline-flex flex-wrap items-baseline gap-x-6 gap-y-0.5">
                          <span className="font-bold">
                            {record?.target_kitab_status ?? 'Belum dicatat'}
                          </span>
                          {record?.target_kitab_note && (
                            <span className="text-slate-600">{record.target_kitab_note}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }

                if (aspect.key === 'hafalan') {
                  const hafalanScore = record?.target_hafalan_score?.trim() || '';
                  const hafalanProgress = record?.target_hafalan_progress?.trim() || '';
                  return (
                    <tr key={aspect.key}>
                      <td className="py-2 px-3 w-56 font-semibold bg-slate-50 text-slate-700">
                        {aspect.label}
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        <div className="inline-flex flex-wrap items-baseline gap-x-6 gap-y-0.5">
                          {hafalanScore && <span className="font-bold">{hafalanScore}</span>}
                          {(hafalanProgress || !hafalanScore) && (
                            <span className="font-semibold">
                              {hafalanProgress || '—'}
                              {record?.target_hafalan_note && (
                                <span className="font-normal text-slate-600">
                                  {' '}
                                  ({record.target_hafalan_note})
                                </span>
                              )}
                            </span>
                          )}
                          {!hafalanProgress && hafalanScore && record?.target_hafalan_note && (
                            <span className="text-slate-600">({record.target_hafalan_note})</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }

                if (aspect.key === 'keamanan') {
                  const statusLabel = record?.target_security_has_violation
                    ? record.target_security_resolved
                      ? 'Ada Pelanggaran (Sudah Diselesaikan)'
                      : 'Ada Pelanggaran (Belum Diselesaikan)'
                    : 'Tidak Ada Pelanggaran / Tertib';
                  return (
                    <tr key={aspect.key}>
                      <td className="py-2 px-3 w-56 font-semibold bg-slate-50 text-slate-700">
                        {aspect.label}
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        <div className="inline-flex flex-wrap items-baseline gap-x-6 gap-y-0.5">
                          <span className="font-semibold">{statusLabel}</span>
                          {record?.target_security_note && (
                            <span className="text-slate-600">{record.target_security_note}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }

                if (aspect.key === 'kehadiran') {
                  return (
                    <tr key={aspect.key}>
                      <td className="py-2 px-3 w-56 font-semibold bg-slate-50 text-slate-700">
                        {aspect.label}
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        <span>
                          Sakit: <strong>{record?.target_attendance_sakit ?? 0}</strong> | Izin:{' '}
                          <strong>{record?.target_attendance_izin ?? 0}</strong> | Alpa:{' '}
                          <strong>{record?.target_attendance_alpa ?? 0}</strong>
                        </span>
                        {record?.target_discipline_note && (
                          <p className="text-slate-600 mt-0.5">{record.target_discipline_note}</p>
                        )}
                      </td>
                    </tr>
                  );
                }

                const customVal = record?.custom_target_values?.[aspect.key]?.trim();
                return (
                  <tr key={aspect.key}>
                    <td className="py-2 px-3 w-56 font-semibold bg-slate-50 text-slate-700">
                      {aspect.label}
                    </td>
                    <td className="py-2 px-3 text-slate-800">
                      <span className="font-semibold">{customVal || '—'}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* C. Catatan & Keputusan Semester 2 */}
      <div className="grid grid-cols-1 gap-3 break-inside-avoid">
        <div className="border border-slate-300 rounded-lg p-3 bg-slate-50/40">
          <p
            className="uppercase text-whi-dark mb-1"
            style={cssOf('transcript_section_title')}
          >
            C. Catatan
          </p>
          <p
            className="leading-relaxed whitespace-pre-line"
            style={{
              ...cssOf('transcript_table_body'),
              color: record?.homeroom_note_color || '#1e293b',
              fontWeight: record?.homeroom_note_bold ? '700' : '400',
              fontStyle: record?.homeroom_note_italic ? 'italic' : 'normal',
            }}
          >
            {record?.homeroom_note?.trim() || '—'}
          </p>
        </div>

        {period.semester === '2' && (
          <div className="border-2 border-whi-dark rounded-lg p-3 bg-whi-soft/50">
            <p
              className="uppercase text-whi-dark mb-0.5"
              style={cssOf('transcript_section_title')}
            >
              D. Keputusan Akhir Tahun (Semester 2)
            </p>
            <p className="text-sm font-extrabold text-slate-900 uppercase">
              {record?.promotion_decision?.trim() || 'BELUM DITETAPKAN'}
            </p>
          </div>
        )}
      </div>

      {/* Blok Pengesahan Rapor (1–5 Penandatangan) */}
      {transcriptSigners.length > 0 && (
        <div className="pt-2 break-inside-avoid">
          <div
            className={
              transcriptSigners.length === 1
                ? 'flex justify-end pr-4'
                : transcriptSigners.length === 2
                  ? 'grid grid-cols-2 gap-6 items-start'
                  : transcriptSigners.length === 3
                    ? 'grid grid-cols-3 gap-4 items-start'
                    : transcriptSigners.length === 4
                      ? 'grid grid-cols-4 gap-3 items-start'
                      : 'grid grid-cols-5 gap-2 items-start'
            }
          >
            {transcriptSigners.map((signer) => (
              <QrSignerBlock
                key={signer.id}
                signer={signer}
                size={78}
                typography={layoutSettings?.report_typography}
              />
            ))}
          </div>
        </div>
      )}

      {/* Footer Resmi */}
      {showFooter && (
        <ReportFooterBlock
          footerDataUrl={footerDataUrl}
          footerText={
            institution?.footer_signature_text ??
            'Dibuat oleh Rapdig (Rapor Digital) Madrasah Diniyah - Sekretariat Pondok Pesantren Wahyu Hidayatul Islam'
          }
          footerStyle={layoutSettings?.footer_text_style}
          className="border-t border-slate-200 pt-2.5 space-y-1.5 break-inside-avoid"
        />
      )}
    </div>
  );
};
