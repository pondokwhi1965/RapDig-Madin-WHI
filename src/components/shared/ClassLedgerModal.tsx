import React from 'react';
import { Award, X } from 'lucide-react';
import type { Student, Subject, SubjectGrade } from '../../types';
import { computeClassLedger, formatSubjectDisplayName } from '../../utils/gradeCalculator';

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
  if (!open) return null;

  const activeSubjects = [...classSubjects]
    .filter((s) => s.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);

  const ledgerRows = computeClassLedger(activeStudents, activeSubjects, periodGrades);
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
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-600 uppercase sticky top-0">
              <tr>
                <th className="py-2.5 px-3 border-b border-slate-200 text-center w-14">Rank</th>
                <th className="py-2.5 px-3 border-b border-slate-200 w-24">NIS</th>
                <th className="py-2.5 px-3 border-b border-slate-200 min-w-[160px]">
                  Nama Santri
                </th>
                {activeSubjects.map((sub) => (
                  <th
                    key={sub.id}
                    className="py-2.5 px-2.5 border-b border-slate-200 text-center min-w-[80px]"
                    title={formatSubjectDisplayName(sub)}
                  >
                    <div className="truncate max-w-[100px]">{sub.subject_name}</div>
                    {sub.kitab_name && (
                      <div className="text-[10px] font-normal text-slate-400 truncate max-w-[100px]">
                        {sub.kitab_name}
                      </div>
                    )}
                  </th>
                ))}
                <th className="py-2.5 px-3 border-b border-slate-200 text-center bg-whi-soft font-bold">
                  Total
                </th>
                <th className="py-2.5 px-3 border-b border-slate-200 text-center bg-whi-soft font-bold">
                  Rata-Rata
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledgerRows.map((row) => {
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
                    <td className="py-2.5 px-3 text-center font-bold text-whi-dark">
                      #{row.rank}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">{row.student.nis}</td>
                    <td className="py-2.5 px-3 text-slate-900">
                      <span>{row.student.full_name}</span>
                      {isMine && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-whi-primary text-white text-[10px] font-bold">
                          SANTRI ANDA
                        </span>
                      )}
                    </td>
                    {activeSubjects.map((sub) => {
                      const val = row.scoresBySubjectId[sub.id];
                      return (
                        <td key={sub.id} className="py-2.5 px-2.5 text-center">
                          {val !== null ? val : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-center font-bold text-whi-dark bg-whi-soft/50">
                      {row.total_score}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-whi-primary bg-whi-soft/50">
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
