import React, { useMemo } from 'react';
import { Award, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import type { Student, Subject, SubjectGrade } from '../../types';
import {
  computeClassLedger,
  formatSubjectDisplayName,
  syncGradesWithExamRules,
} from '../../utils/gradeCalculator';
import { SortableHeader } from './SortableHeader';
import { sortRowsBy, useTableSort } from '../../hooks/useTableSort';

interface ClassLedgerModalProps {
  open: boolean;
  onClose: () => void;
  classNameLabel: string;
  periodLabel: string;
  highlightStudentId: string;
  activeStudents: Student[];
  classSubjects: Subject[];
  periodGrades: SubjectGrade[];
}

export const ClassLedgerModal: React.FC<ClassLedgerModalProps> = ({
  open,
  onClose,
  classNameLabel,
  periodLabel,
  highlightStudentId,
  activeStudents,
  classSubjects,
  periodGrades,
}) => {
  const { examSettings, reportRecords } = useAppData();
  const redThreshold =
    examSettings?.red_score_threshold === null
      ? null
      : (examSettings?.red_score_threshold ?? 50);
  const { sortKey, sortDir, toggleSort } = useTableSort<string>('rank', 'asc');
  const activeSubjects = useMemo(
    () => [...classSubjects].filter((s) => s.is_active).sort((a, b) => a.sort_order - b.sort_order),
    [classSubjects]
  );

  const syncedPeriodGrades = useMemo(
    () => syncGradesWithExamRules(periodGrades, examSettings, reportRecords),
    [periodGrades, examSettings, reportRecords]
  );

  const ledgerRows = useMemo(
    () => computeClassLedger(activeStudents, activeSubjects, syncedPeriodGrades),
    [activeStudents, activeSubjects, syncedPeriodGrades]
  );
  const sortedRows = useMemo(
    () =>
      sortRowsBy(ledgerRows, sortDir, (r) => {
        if (sortKey === 'nis') return r.student.nis;
        if (sortKey === 'full_name') return r.student.full_name;
        if (sortKey === 'gender') return r.student.gender;
        if (sortKey === 'total_score') return r.total_score;
        if (sortKey === 'average_score') return r.average_score;
        if (sortKey.startsWith('sub:')) return r.scoresBySubjectId[sortKey.slice(4)] ?? -1;
        return r.rank;
      }),
    [ledgerRows, sortKey, sortDir]
  );
  if (!open) return null;
  const classAvg =
    ledgerRows.length > 0
      ? (
          ledgerRows.reduce((sum, r) => sum + r.average_score, 0) / ledgerRows.length
        ).toFixed(2)
      : '—';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 sm:p-6 no-print">
      <div className="bg-white rounded-2xl border border-emerald-200 shadow-xl max-w-6xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-whi-dark text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-whi-light shrink-0" />
            <div>
              <h2 className="font-bold text-sm sm:text-base">
                Leger Nilai Satu Kelas — {classNameLabel}
              </h2>
              <p className="text-xs text-emerald-200">
                {periodLabel} • Rata-rata Kelas: <strong>{classAvg}</strong> • Baris santri Anda disorot hijau.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white"
            aria-label="Tutup leger kelas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <table className="min-w-max w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-600 uppercase sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3 border-b border-slate-200 text-center whitespace-nowrap">
                  <SortableHeader label="Rank" active={sortKey === 'rank'} dir={sortDir} onClick={() => toggleSort('rank')} />
                </th>
                <th className="py-2.5 px-3 border-b border-slate-200 whitespace-nowrap">
                  <SortableHeader label="NIS" active={sortKey === 'nis'} dir={sortDir} onClick={() => toggleSort('nis')} />
                </th>
                <th className="py-2.5 px-3 border-b border-slate-200 whitespace-nowrap">
                  <SortableHeader label="Nama Santri" active={sortKey === 'full_name'} dir={sortDir} onClick={() => toggleSort('full_name')} />
                </th>
                <th className="py-2.5 px-3 border-b border-slate-200 text-center whitespace-nowrap">
                  <SortableHeader label="L/P" active={sortKey === 'gender'} dir={sortDir} onClick={() => toggleSort('gender')} className="mx-auto" />
                </th>
                {activeSubjects.map((sub) => (
                  <th
                    key={sub.id}
                    className="py-2.5 px-2.5 border-b border-slate-200 text-center whitespace-nowrap"
                    title={formatSubjectDisplayName(sub)}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(`sub:${sub.id}`)}
                      className="w-full text-center hover:text-whi-dark cursor-pointer"
                    >
                      <div>{sub.subject_name}</div>
                      {sub.kitab_name && (
                        <div className="text-[10px] font-normal text-slate-400">
                          {sub.kitab_name}
                        </div>
                      )}
                    </button>
                  </th>
                ))}
                <th className="py-2.5 px-3 border-b border-slate-200 text-center bg-whi-soft font-bold whitespace-nowrap">
                  <SortableHeader label="Total" active={sortKey === 'total_score'} dir={sortDir} onClick={() => toggleSort('total_score')} />
                </th>
                <th className="py-2.5 px-3 border-b border-slate-200 text-center bg-whi-soft font-bold whitespace-nowrap">
                  <SortableHeader label="Rata-Rata" active={sortKey === 'average_score'} dir={sortDir} onClick={() => toggleSort('average_score')} />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedRows.map((row) => {
                const isMine = row.student.id === highlightStudentId;
                return (
                  <tr
                    key={row.student.id}
                    className={
                      isMine
                        ? 'bg-emerald-100/90 ring-2 ring-inset ring-whi-primary font-semibold'
                        : 'hover:bg-slate-50'
                    }
                  >
                    <td className="py-2.5 px-3 text-center font-bold text-whi-dark whitespace-nowrap">
                      #{row.rank}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {row.student.nis}
                    </td>
                    <td className="py-2.5 px-3 text-slate-900 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 whitespace-nowrap">
                        <span>{row.student.full_name}</span>
                        {isMine && (
                          <span className="px-2 py-0.5 rounded bg-whi-primary text-white text-[10px] font-bold whitespace-nowrap shrink-0">
                            SANTRI ANDA
                          </span>
                        )}
                      </div>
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
                    {activeSubjects.map((sub) => {
                      const val = row.scoresBySubjectId[sub.id];
                      const isRed = redThreshold !== null && val !== null && val < redThreshold;
                      return (
                        <td
                          key={sub.id}
                          className={`py-2.5 px-2.5 text-center whitespace-nowrap ${
                            isRed ? 'text-rose-600 font-bold' : ''
                          }`}
                        >
                          {val !== null ? val : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-center font-bold text-whi-dark bg-whi-soft/50 whitespace-nowrap">
                      {row.total_score}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-whi-primary bg-whi-soft/50 whitespace-nowrap">
                      {row.average_score}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-whi-primary text-white text-xs sm:text-sm font-semibold"
          >
            Tutup Leger
          </button>
        </div>
      </div>
    </div>
  );
};
