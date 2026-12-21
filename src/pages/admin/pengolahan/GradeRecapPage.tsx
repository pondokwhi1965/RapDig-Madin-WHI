import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { BarChart3, CheckCircle2, Filter, AlertTriangle, Download, Printer } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { DEFAULT_EXAM_COMPONENTS } from '../../../constants';
import {
  calculateFinalScore,
  computeClassLedger,
  formatSubjectDisplayName,
  hasFilledSubjectGrade,
} from '../../../utils/gradeCalculator';
import { exportClassLedgerToPdf } from '../../../utils/ledgerPdfExporter';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';

export const GradeRecapPage: React.FC = () => {
  const { canAccessClass } = useAuth();
  const {
    activePeriod,
    classes,
    students,
    subjects,
    subjectGrades,
    reportRecords,
    examSettings,
    institution,
    kopDataUrl,
    logoDataUrl,
  } = useAppData();

  const visibleClasses = useMemo(
    () => classes.filter((c) => c.is_active && canAccessClass(c.id)),
    [classes, canAccessClass]
  );

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const { sortKey, sortDir, toggleSort } = useTableSort<string>('rank', 'asc');

  useEffect(() => {
    if (visibleClasses.length > 0 && !visibleClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(visibleClasses[0].id);
    }
  }, [visibleClasses, selectedClassId]);

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.class_id === selectedClassId && s.active_status === 'AKTIF')
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, selectedClassId]
  );

  const classSubjects = useMemo(
    () =>
      subjects
        .filter((s) => s.class_id === selectedClassId && s.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [subjects, selectedClassId]
  );

  const periodClassGrades = useMemo(
    () =>
      subjectGrades.filter(
        (g) => g.period_id === activePeriod?.id && g.class_id === selectedClassId
      ),
    [subjectGrades, activePeriod?.id, selectedClassId]
  );

  const syncedPeriodGrades = useMemo(() => {
    const examCardTakenMap = new Map<string, boolean>();
    for (const rec of reportRecords) {
      if (rec.period_id === activePeriod?.id) {
        examCardTakenMap.set(rec.student_id, Boolean(rec.exam_card_taken));
      }
    }

    if (!examSettings) {
      return periodClassGrades.map((g) =>
        hasFilledSubjectGrade(g) ? g : { ...g, final_score: null }
      );
    }

    const activeComps = examSettings.components.filter((c) => c.active);
    const uncollectedHidden = examSettings.uncollected_card_hidden_components ?? [];
    const hideAll = uncollectedHidden.includes('ALL');
    const hiddenCalc = examSettings.hidden_score_calculation ?? 'INCLUDE';

    return periodClassGrades.map((g) => {
      if (!hasFilledSubjectGrade(g)) {
        return { ...g, final_score: null };
      }
      const hiddenMap: Record<string, boolean> = { ...(g.hidden_components ?? {}) };
      if (!examCardTakenMap.get(g.student_id) && uncollectedHidden.length > 0) {
        for (const comp of activeComps) {
          if (hideAll || uncollectedHidden.includes(comp.code)) {
            hiddenMap[comp.code] = true;
          }
        }
      }
      const liveFinal = calculateFinalScore(
        g.component_scores,
        examSettings.components,
        examSettings.calculation_mode,
        {
          hiddenComponents: hiddenMap,
          hiddenCalculation: hiddenCalc,
        }
      );
      return { ...g, final_score: liveFinal };
    });
  }, [periodClassGrades, reportRecords, activePeriod?.id, examSettings]);

  const activeExamComponents = useMemo(
    () => (examSettings?.components ?? DEFAULT_EXAM_COMPONENTS).filter((c) => c.active),
    [examSettings?.components]
  );

  const redThreshold =
    examSettings?.red_score_threshold === null
      ? null
      : (examSettings?.red_score_threshold ?? 50);

  const periodGradeByPair = useMemo(() => {
    const map = new Map<string, (typeof periodClassGrades)[number]>();
    for (const g of periodClassGrades) {
      map.set(`${g.student_id}::${g.subject_id}`, g);
    }
    return map;
  }, [periodClassGrades]);

  const countFilledComponentsForPair = (studentId: string, subjectId: string): number => {
    const g = periodGradeByPair.get(`${studentId}::${subjectId}`);
    if (!g) return 0;
    if (activeExamComponents.length === 0) {
      return hasFilledSubjectGrade(g) ? 1 : 0;
    }
    let count = 0;
    for (const comp of activeExamComponents) {
      const raw =
        g.component_scores?.[comp.code] ??
        (comp.code === 'KATABAH' ? g.component_scores?.['KITABAH'] : undefined);
      if (typeof raw === 'number' && !Number.isNaN(raw)) {
        count += 1;
      }
    }
    return count;
  };

  const isSubjectFullyFilled = (studentId: string, subjectId: string): boolean => {
    const needed = Math.max(1, activeExamComponents.length);
    return countFilledComponentsForPair(studentId, subjectId) >= needed;
  };

  const ledgerRows = useMemo(
    () => computeClassLedger(activeStudents, classSubjects, syncedPeriodGrades),
    [activeStudents, classSubjects, syncedPeriodGrades]
  );

  const completeCountByStudentId = useMemo(() => {
    const map = new Map<string, number>();
    for (const st of activeStudents) {
      let c = 0;
      for (const sub of classSubjects) {
        if (isSubjectFullyFilled(st.id, sub.id)) c += 1;
      }
      map.set(st.id, c);
    }
    return map;
  }, [activeStudents, classSubjects, periodGradeByPair, activeExamComponents]);

  const displayedRows = useMemo(() => {
    const base = onlyIncomplete
      ? ledgerRows.filter(
          (row) => (completeCountByStudentId.get(row.student.id) ?? 0) < classSubjects.length
        )
      : ledgerRows;
    return sortRowsBy(base, sortDir, (row) => {
      if (sortKey === 'nis') return row.student.nis;
      if (sortKey === 'full_name') return row.student.full_name;
      if (sortKey === 'gender') return row.student.gender;
      if (sortKey === 'total_score') return row.total_score;
      if (sortKey === 'average_score') return row.average_score;
      if (sortKey === 'status') return completeCountByStudentId.get(row.student.id) ?? 0;
      if (sortKey.startsWith('sub:')) {
        const sid = sortKey.slice(4);
        return row.scoresBySubjectId[sid] ?? -1;
      }
      return row.rank;
    });
  }, [ledgerRows, onlyIncomplete, classSubjects.length, completeCountByStudentId, sortKey, sortDir]);

  const selectedClass = visibleClasses.find((c) => c.id === selectedClassId) ?? null;

  const handleDownloadLegerExcel = () => {
    const colCount = 7 + classSubjects.length;
    const headerRow = [
      'Rank',
      'NIS',
      'Nama Santri',
      'L/P',
      ...classSubjects.map((s) => formatSubjectDisplayName(s)),
      'Jumlah',
      'Rata-Rata',
      'Status',
    ];
    const dataRows = displayedRows.map((row) => [
      row.rank,
      row.student.nis,
      row.student.full_name,
      row.student.gender,
      ...classSubjects.map((sub) => {
        const sc = row.scoresBySubjectId[sub.id];
        return typeof sc === 'number' ? sc : '';
      }),
      row.total_score,
      row.average_score,
      row.filled_count >= classSubjects.length
        ? 'Lengkap'
        : `${row.filled_count}/${classSubjects.length}`,
    ]);

    const aoa: (string | number)[][] = [
      [institution?.foundation_name || 'YAYASAN WAHYU HIDAYATUL ISLAM'],
      [institution?.school_name || 'MADRASAH DINIYAH WAHYU HIDAYATUL ISLAM'],
      [institution?.address || ''],
      [],
      [`LEGER NILAI RAPOR — KELAS ${selectedClass?.name ?? ''}`],
      [
        `Tahun Pelajaran: ${activePeriod?.academic_year ?? '-'} | Semester: ${
          activePeriod?.semester === '2' ? '2 (Genap)' : '1 (Ganjil)'
        }`,
      ],
      [],
      headerRow,
      ...dataRows,
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges'] = [0, 1, 2, 4, 5].map((r) => ({
      s: { r, c: 0 },
      e: { r, c: Math.max(0, colCount - 1) },
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leger Rapor');
    const safeClass = (selectedClass?.name || 'Kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const safeYear = (activePeriod?.academic_year || '').replace(/[^0-9-]+/g, '-');
    XLSX.writeFile(wb, `Leger_Rapor_${safeClass}_${safeYear}.xlsx`);
  };

  const handlePrintLegerPdf = () => {
    if (displayedRows.length === 0) return;
    exportClassLedgerToPdf({
      rows: displayedRows,
      subjects: classSubjects,
      className: selectedClass?.name ?? 'Kelas',
      period: activePeriod,
      institution,
      kopDataUrl,
      logoDataUrl,
      redThreshold,
    });
  };

  return (
    <div className="space-y-5">
      <style>{`@media print { @page { size: landscape; margin: 10mm; } }`}</style>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-whi-primary" />
            <span>Rekap Nilai & Pemantauan Progres</span>
          </h1>
          <p className="text-sm text-slate-500">
            Matriks nilai akhir per kelas, total, rata-rata, peringkat, dan indikator pengisian per mapel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {visibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyIncomplete((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              onlyIncomplete
                ? 'bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Tampilkan yang Belum Lengkap / Kosong</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadLegerExcel}
            disabled={displayedRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Leger Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrintLegerPdf}
            disabled={displayedRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-whi-primary text-white hover:bg-whi-dark disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download / Cetak Leger PDF</span>
          </button>
        </div>
      </div>

      {/* Progres Pengisian per Mata Pelajaran */}
      <div className="bg-white rounded-xl border border-emerald-100 p-4 shadow-xs space-y-3 no-print">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-sm text-slate-800">
            Progres Pengisian per Mata Pelajaran / Kitab
          </h2>
          {selectedClassId && (
            <Link
              to={`/admin/input-nilai/${selectedClassId}`}
              className="text-xs font-semibold text-whi-primary hover:underline"
            >
              Lengkapi di Input Nilai →
            </Link>
          )}
        </div>

        {classSubjects.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada mata pelajaran aktif di kelas ini.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {classSubjects.map((sub) => {
              const total = activeStudents.length;
              const filledStudents = activeStudents.filter((st) =>
                isSubjectFullyFilled(st.id, sub.id)
              ).length;
              const expectedEntries = total * Math.max(1, activeExamComponents.length);
              const filledEntries = activeStudents.reduce(
                (acc, st) => acc + countFilledComponentsForPair(st.id, sub.id),
                0
              );
              const pct =
                expectedEntries > 0
                  ? filledEntries >= expectedEntries
                    ? 100
                    : Math.min(99, Math.round((filledEntries / expectedEntries) * 100))
                  : 0;
              const done = expectedEntries > 0 && filledEntries >= expectedEntries;

              return (
                <div
                  key={sub.id}
                  className={`p-3 rounded-lg border ${
                    done ? 'border-emerald-200 bg-whi-soft/50' : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="text-slate-800 truncate">{formatSubjectDisplayName(sub)}</span>
                    <span className={done ? 'text-emerald-700' : 'text-amber-700'}>
                      {filledStudents}/{total} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-white rounded-full overflow-hidden mt-2 border border-slate-200">
                    <div
                      className={`h-full rounded-full ${done ? 'bg-whi-primary' : 'bg-amber-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Kop Lembaga khusus Cetak / PDF Leger */}
      <div className="hidden print:block mb-4 border-b-2 border-slate-800 pb-3">
        {kopDataUrl ? (
          <img src={kopDataUrl} alt="Kop Lembaga" className="w-full max-h-28 object-contain mx-auto mb-2" />
        ) : (
          <div className="flex items-center justify-center gap-4 text-center">
            {logoDataUrl && <img src={logoDataUrl} alt="Logo" className="w-16 h-16 object-contain" />}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                {institution?.foundation_name || 'YAYASAN WAHYU HIDAYATUL ISLAM'}
              </p>
              <p className="text-base font-bold uppercase text-slate-900">
                {institution?.school_name || 'MADRASAH DINIYAH WAHYU HIDAYATUL ISLAM'}
              </p>
              {institution?.address && <p className="text-xs text-slate-600">{institution.address}</p>}
            </div>
          </div>
        )}
        <div className="text-center mt-2">
          <p className="text-sm font-bold uppercase text-slate-900">
            LEGER NILAI RAPOR — KELAS {selectedClass?.name ?? '-'}
          </p>
          <p className="text-xs text-slate-700">
            Tahun Pelajaran: {activePeriod?.academic_year ?? '-'} | Semester:{' '}
            {activePeriod?.semester === '2' ? '2 (Genap)' : '1 (Ganjil)'}
          </p>
        </div>
      </div>

      {/* Matriks Rekap Nilai Kelas */}
      <div className="bg-white rounded-xl border border-emerald-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-3 whitespace-nowrap text-center">
                  <SortableHeader label="Rank" active={sortKey === 'rank'} dir={sortDir} onClick={() => toggleSort('rank')} />
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <SortableHeader label="NIS" active={sortKey === 'nis'} dir={sortDir} onClick={() => toggleSort('nis')} />
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <SortableHeader label="Nama Santri" active={sortKey === 'full_name'} dir={sortDir} onClick={() => toggleSort('full_name')} />
                </th>
                <th className="py-3 px-3 text-center whitespace-nowrap">
                  <SortableHeader label="L/P" active={sortKey === 'gender'} dir={sortDir} onClick={() => toggleSort('gender')} className="mx-auto" />
                </th>
                {classSubjects.map((sub) => (
                  <th key={sub.id} className="py-3 px-3 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort(`sub:${sub.id}`)}
                      className="w-full text-center hover:text-whi-dark cursor-pointer whitespace-nowrap"
                      title={`Urutkan ${formatSubjectDisplayName(sub)}`}
                    >
                      <div className="whitespace-nowrap">{sub.subject_name}</div>
                      {sub.kitab_name && (
                        <div className="text-[10px] font-normal text-slate-400 whitespace-nowrap">
                          {sub.kitab_name}
                        </div>
                      )}
                    </button>
                  </th>
                ))}
                <th className="py-3 px-3 text-center bg-whi-soft/70 font-bold whitespace-nowrap">
                  <SortableHeader label="Total" active={sortKey === 'total_score'} dir={sortDir} onClick={() => toggleSort('total_score')} />
                </th>
                <th className="py-3 px-3 text-center bg-whi-soft/70 font-bold whitespace-nowrap">
                  <SortableHeader label="Rata-Rata" active={sortKey === 'average_score'} dir={sortDir} onClick={() => toggleSort('average_score')} />
                </th>
                <th className="py-3 px-3 text-center whitespace-nowrap">
                  <SortableHeader label="Status" active={sortKey === 'status'} dir={sortDir} onClick={() => toggleSort('status')} />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={classSubjects.length + 7} className="py-8 text-center text-slate-500">
                    {onlyIncomplete
                      ? 'Seluruh santri di kelas ini sudah terisi lengkap nilai mapelnya.'
                      : 'Belum ada data santri aktif di kelas ini.'}
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => {
                  const completeCount = completeCountByStudentId.get(row.student.id) ?? 0;
                  const complete =
                    classSubjects.length > 0 && completeCount === classSubjects.length;
                  return (
                    <tr key={row.student.id} className="hover:bg-whi-soft/30">
                      <td className="py-2.5 px-3 text-center font-bold text-whi-dark whitespace-nowrap">
                        #{row.rank}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {row.student.nis}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {row.student.full_name}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            row.student.gender === 'L'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-pink-50 text-pink-700'
                          }`}
                        >
                          {row.student.gender}
                        </span>
                      </td>
                      {classSubjects.map((sub) => {
                        const score = row.scoresBySubjectId[sub.id];
                        const isRed =
                          redThreshold !== null && score !== null && score < redThreshold;
                        return (
                          <td
                            key={sub.id}
                            className={`py-2.5 px-3 text-center whitespace-nowrap ${
                              score === null
                                ? 'bg-amber-50/70 text-amber-600 font-medium'
                                : isRed
                                  ? 'text-rose-600 font-bold'
                                  : 'text-slate-800'
                            }`}
                          >
                            {score !== null ? score : '—'}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-center font-bold text-whi-dark bg-whi-soft/40 whitespace-nowrap">
                        {row.total_score}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-whi-primary bg-whi-soft/40 whitespace-nowrap">
                        {row.average_score}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {complete ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3" /> Lengkap
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 whitespace-nowrap">
                            <AlertTriangle className="w-3 h-3" /> {completeCount}/
                            {classSubjects.length}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
