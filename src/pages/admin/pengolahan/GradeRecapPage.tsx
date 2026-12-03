import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, CheckCircle2, Filter, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { computeClassLedger, formatSubjectDisplayName } from '../../../utils/gradeCalculator';

export const GradeRecapPage: React.FC = () => {
  const { canAccessClass } = useAuth();
  const { activePeriod, classes, students, subjects, subjectGrades } = useAppData();

  const visibleClasses = useMemo(
    () => classes.filter((c) => c.is_active && canAccessClass(c.id)),
    [classes, canAccessClass]
  );

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);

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

  const ledgerRows = useMemo(
    () => computeClassLedger(activeStudents, classSubjects, periodClassGrades),
    [activeStudents, classSubjects, periodClassGrades]
  );

  const displayedRows = onlyIncomplete
    ? ledgerRows.filter((row) => row.filled_count < classSubjects.length)
    : ledgerRows;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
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
        </div>
      </div>

      {/* Progres Pengisian per Mata Pelajaran */}
      <div className="bg-white rounded-xl border border-emerald-100 p-4 shadow-xs space-y-3">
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
              const filled = activeStudents.filter((st) =>
                periodClassGrades.some(
                  (g) =>
                    g.student_id === st.id &&
                    g.subject_id === sub.id &&
                    typeof g.final_score === 'number'
                )
              ).length;
              const total = activeStudents.length;
              const pct = total > 0 ? Math.round((filled / total) * 100) : 0;
              const done = total > 0 && filled === total;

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
                      {filled}/{total} ({pct}%)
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

      {/* Matriks Rekap Nilai Kelas */}
      <div className="bg-white rounded-xl border border-emerald-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-3 w-14 text-center">Rank</th>
                <th className="py-3 px-3 w-24">NIS</th>
                <th className="py-3 px-3 min-w-[170px]">Nama Santri</th>
                {classSubjects.map((sub) => (
                  <th key={sub.id} className="py-3 px-2.5 text-center min-w-[90px]">
                    <div className="truncate max-w-[110px]" title={formatSubjectDisplayName(sub)}>
                      {sub.subject_name}
                    </div>
                    {sub.kitab_name && (
                      <div className="text-[10px] font-normal text-slate-400 truncate max-w-[110px]">
                        {sub.kitab_name}
                      </div>
                    )}
                  </th>
                ))}
                <th className="py-3 px-3 text-center bg-whi-soft/70 font-bold">Total</th>
                <th className="py-3 px-3 text-center bg-whi-soft/70 font-bold">Rata-Rata</th>
                <th className="py-3 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={classSubjects.length + 6} className="py-8 text-center text-slate-500">
                    {onlyIncomplete
                      ? 'Seluruh santri di kelas ini sudah terisi lengkap nilai mapelnya.'
                      : 'Belum ada data santri aktif di kelas ini.'}
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => {
                  const complete =
                    classSubjects.length > 0 && row.filled_count === classSubjects.length;
                  return (
                    <tr key={row.student.id} className="hover:bg-whi-soft/30">
                      <td className="py-2.5 px-3 text-center font-bold text-whi-dark">
                        #{row.rank}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {row.student.nis}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {row.student.full_name}
                      </td>
                      {classSubjects.map((sub) => {
                        const score = row.scoresBySubjectId[sub.id];
                        return (
                          <td
                            key={sub.id}
                            className={`py-2.5 px-2.5 text-center ${
                              score === null ? 'bg-amber-50/70 text-amber-600 font-medium' : 'text-slate-800'
                            }`}
                          >
                            {score !== null ? score : '—'}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-center font-bold text-whi-dark bg-whi-soft/40">
                        {row.total_score}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-whi-primary bg-whi-soft/40">
                        {row.average_score}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {complete ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" /> Lengkap
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                            <AlertTriangle className="w-3 h-3" /> {row.filled_count}/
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
