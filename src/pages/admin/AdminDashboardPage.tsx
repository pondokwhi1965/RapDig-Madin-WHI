import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  BookText,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  UsersRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import {
  formatCutOffCountdown,
  getCutOffRemainingMs,
  isCutOffLocked,
} from '../../utils/cutoffHelper';
import { DEFAULT_EXAM_COMPONENTS } from '../../constants';
import { classifyStudentsResidu } from '../../utils/validators';
import { hasFilledSubjectGrade } from '../../utils/gradeCalculator';
import { SortableHeader } from '../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../hooks/useTableSort';

export const AdminDashboardPage: React.FC = () => {
  const { user, role, canAccessClass } = useAuth();
  const {
    activePeriod,
    classes,
    students,
    subjects,
    examSettings,
    subjectGrades,
    reportRecords,
    appSettings,
  } = useAppData();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!appSettings?.cutoff_deadline_at || appSettings?.cutoff_locked) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [appSettings?.cutoff_deadline_at, appSettings?.cutoff_locked]);

  const cutOffLocked = isCutOffLocked(appSettings, nowMs);
  const cutOffRemainingMs = getCutOffRemainingMs(appSettings, nowMs);

  const visibleClasses = classes.filter((c) => c.is_active && canAccessClass(c.id));
  const { sortKey, sortDir, toggleSort } = useTableSort<
    'class_name' | 'students' | 'subjects' | 'completion' | 'validated'
  >('class_name', 'asc');
  const activeStudents = students.filter(
    (s) => s.active_status === 'AKTIF' && canAccessClass(s.class_id)
  );
  const residuIds = classifyStudentsResidu(students).allResiduIds;
  const residuStudentsCount = activeStudents.filter((s) => residuIds.has(s.id)).length;
  const validStudentsCount = activeStudents.length - residuStudentsCount;

  const periodRecords = reportRecords.filter((r) => r.period_id === activePeriod?.id);
  const publishedCount = activeStudents.filter((s) => {
    if (residuIds.has(s.id)) return false;
    const rec = periodRecords.find((r) => r.student_id === s.id);
    return rec ? rec.release_status_code === 'TERBIT' : true;
  }).length;
  const heldCount = activeStudents.length - publishedCount;

  const activeComponents = (examSettings?.components ?? DEFAULT_EXAM_COMPONENTS).filter(
    (c) => c.active
  );

  const periodGrades = subjectGrades.filter(
    (g) =>
      g.period_id === activePeriod?.id &&
      g.final_score !== null &&
      hasFilledSubjectGrade(g) &&
      canAccessClass(g.class_id)
  );
  const overallAvg =
    periodGrades.length > 0
      ? (
          periodGrades.reduce((sum, g) => sum + (g.final_score ?? 0), 0) / periodGrades.length
        ).toFixed(2)
      : '—';

  const visibleSubjects = subjects.filter((s) => canAccessClass(s.class_id));
  const activeSubjectsCount = visibleSubjects.filter((s) => s.is_active).length;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#09351a] via-[#0f5228] to-[#1a7a3b] text-white p-5 sm:p-6 shadow-lg shadow-[#09351a]/20">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 relative z-10">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#84d325] text-[#0f2000] text-[11px] font-bold uppercase tracking-wider mb-2 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0f4624]" />
              {role === 'SUPER_ADMIN' ? 'Panel Super Admin' : 'Panel Admin Kelas'}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Selamat datang, {user?.full_name}
            </h1>
            <p className="text-xs sm:text-sm text-[#c8ffcb] mt-1">
              {activePeriod
                ? `Periode Aktif: TP ${activePeriod.academic_year} • Semester ${activePeriod.semester}`
                : 'Belum ada periode akademik aktif'}
            </p>
          </div>

          {(cutOffRemainingMs !== null || cutOffLocked) && (
            <div
              className={`rounded-2xl px-4 py-2.5 border backdrop-blur-xs text-left sm:text-right shrink-0 ${
                cutOffLocked
                  ? 'bg-rose-500/20 border-rose-300/40 text-white'
                  : 'bg-amber-400/20 border-amber-300/50 text-white'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200 flex items-center sm:justify-end gap-1.5">
                {cutOffLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-rose-300" />
                    <span>CutOff Input Nilai</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 text-amber-200" />
                    <span>Hitung Mundur CutOff</span>
                  </>
                )}
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight leading-tight mt-0.5">
                {cutOffLocked ? 'TERKUNCI' : formatCutOffCountdown(cutOffRemainingMs!)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Kartu Statistik Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="eco-card rounded-2xl p-5 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#4d6a55] uppercase tracking-wide">Santri Aktif</span>
            <div className="w-10 h-10 rounded-xl bg-[#e8f4e8] text-[#1b7e3c] flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#0f2617] mt-3">{activeStudents.length}</p>
          <div className="flex items-center gap-3 mt-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e4f7d3] text-[#1b7e3c] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> {validStudentsCount} VALID
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#fff4de] text-[#b86e00] font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" /> {residuStudentsCount} RESIDU
            </span>
          </div>
        </div>

        <div className="eco-card rounded-2xl p-5 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#4d6a55] uppercase tracking-wide">Mapel & Kitab</span>
            <div className="w-10 h-10 rounded-xl bg-[#e8f4e8] text-[#1b7e3c] flex items-center justify-center">
              <BookText className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#0f2617] mt-3">{activeSubjectsCount}</p>
          <p className="text-xs text-[#4d6a55] mt-2">
            Total {visibleSubjects.length} mapel terdaftar (pengampu manual)
          </p>
        </div>

        <div className="eco-card rounded-2xl p-5 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#4d6a55] uppercase tracking-wide">
              {role === 'SUPER_ADMIN' ? 'Kelas / Rombel' : 'Kelas Binaan'}
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#e8f4e8] text-[#1b7e3c] flex items-center justify-center">
              <UsersRound className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#0f2617] mt-3">{visibleClasses.length}</p>
          <p className="text-xs text-[#4d6a55] mt-2">
            Rombel aktif pada periode berjalan
          </p>
        </div>

        <div className="eco-card rounded-2xl p-5 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#4d6a55] uppercase tracking-wide">Status Rapor</span>
            <div className="w-10 h-10 rounded-xl bg-[#e4f7d3] text-[#0f4624] flex items-center justify-center">
              <BookOpenCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#0f2617] mt-3">{publishedCount} TERBIT</p>
          <p className="text-xs text-[#4d6a55] mt-2">{heldCount} ditahan / belum terbit</p>
        </div>
      </div>

      {/* Ringkasan Akademik & Progres Input */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="eco-card rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="w-5 h-5 text-whi-primary" />
            <h2 className="font-bold text-[#0f2617]">Ringkasan Akademik</h2>
          </div>
          <div className="bg-gradient-to-br from-[#e8f4e8] to-[#f0f5f0] rounded-xl p-4 border border-[#d5e8d8]">
            <p className="text-xs font-semibold text-[#4d6a55]">Rata-Rata Nilai Keseluruhan</p>
            <p className="text-3xl font-extrabold text-[#0f4624] mt-1">{overallAvg}</p>
            <p className="text-xs text-slate-500 mt-1">
              {periodGrades.length === 0
                ? 'Belum ada nilai ujian yang diinput pada periode ini.'
                : `Berdasarkan ${periodGrades.length} entri nilai akhir mapel.`}
            </p>
          </div>
          <div className="mt-4 space-y-2 text-xs text-slate-600">
            <p className="font-semibold text-slate-700">Pintasan Master Data:</p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/admin/master/santri"
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-whi-soft text-slate-700 hover:text-whi-dark font-medium"
              >
                Kelola Santri
              </Link>
              <Link
                to="/admin/master/mapel"
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-whi-soft text-slate-700 hover:text-whi-dark font-medium"
              >
                Kelola Mapel & Kitab
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 eco-card rounded-2xl p-5">
          <h2 className="font-bold text-[#0f2617] mb-3">Progres Input Nilai per Kelas</h2>
          {visibleClasses.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Belum ada kelas aktif yang dapat ditampilkan.
            </p>
          ) : (
            <div className="overflow-x-auto">
              {(() => {
                const classRows = visibleClasses.map((cls) => {
                  const clsStudents = activeStudents.filter((s) => s.class_id === cls.id);
                  const clsSubjects = subjects.filter((s) => s.class_id === cls.id && s.is_active);
                  const gradeMap = new Map<string, (typeof subjectGrades)[number]>();
                  for (const g of subjectGrades) {
                    if (g.period_id === activePeriod?.id && g.class_id === cls.id) {
                      gradeMap.set(`${g.student_id}::${g.subject_id}`, g);
                    }
                  }
                  const expectedEntries =
                    clsStudents.length * clsSubjects.length * Math.max(1, activeComponents.length);
                  let filledEntries = 0;
                  for (const st of clsStudents) {
                    for (const sub of clsSubjects) {
                      const g = gradeMap.get(`${st.id}::${sub.id}`);
                      if (!g) continue;
                      if (activeComponents.length === 0) {
                        if (hasFilledSubjectGrade(g)) filledEntries += 1;
                      } else {
                        for (const comp of activeComponents) {
                          const raw =
                            g.component_scores?.[comp.code] ??
                            (comp.code === 'KATABAH' ? g.component_scores?.['KITABAH'] : undefined);
                          if (typeof raw === 'number' && !Number.isNaN(raw)) {
                            filledEntries += 1;
                          }
                        }
                      }
                    }
                  }
                  const pct =
                    expectedEntries > 0
                      ? filledEntries >= expectedEntries
                        ? 100
                        : Math.min(99, Math.round((filledEntries / expectedEntries) * 100))
                      : 0;
                  const validatedCount = periodRecords.filter(
                    (r) => r.class_id === cls.id && r.is_validated
                  ).length;
                  return {
                    cls,
                    studentCount: clsStudents.length,
                    subjectCount: clsSubjects.length,
                    pct,
                    validatedCount,
                  };
                });
                const sortedClassRows = sortRowsBy(classRows, sortDir, (row) => {
                  switch (sortKey) {
                    case 'students':
                      return row.studentCount;
                    case 'subjects':
                      return row.subjectCount;
                    case 'completion':
                      return row.pct;
                    case 'validated':
                      return row.validatedCount;
                    case 'class_name':
                    default:
                      return row.cls.name;
                  }
                });
                return (
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">
                          <SortableHeader
                            label="Kelas / Rombel"
                            active={sortKey === 'class_name'}
                            dir={sortDir}
                            onClick={() => toggleSort('class_name')}
                          />
                        </th>
                        <th className="py-2.5 px-3 text-center">
                          <SortableHeader
                            label="Santri Aktif"
                            active={sortKey === 'students'}
                            dir={sortDir}
                            onClick={() => toggleSort('students')}
                            className="mx-auto"
                          />
                        </th>
                        <th className="py-2.5 px-3 text-center">
                          <SortableHeader
                            label="Mapel"
                            active={sortKey === 'subjects'}
                            dir={sortDir}
                            onClick={() => toggleSort('subjects')}
                            className="mx-auto"
                          />
                        </th>
                        <th className="py-2.5 px-3 text-center">
                          <SortableHeader
                            label="Kelengkapan Nilai"
                            active={sortKey === 'completion'}
                            dir={sortDir}
                            onClick={() => toggleSort('completion')}
                            className="mx-auto"
                          />
                        </th>
                        <th className="py-2.5 px-3 text-center">
                          <SortableHeader
                            label="Validasi"
                            active={sortKey === 'validated'}
                            dir={sortDir}
                            onClick={() => toggleSort('validated')}
                            className="mx-auto"
                          />
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedClassRows.map(({ cls, studentCount, subjectCount, pct, validatedCount }) => (
                        <tr key={cls.id} className="hover:bg-whi-soft/50">
                          <td className="py-2.5 px-3 font-medium text-slate-800">{cls.name}</td>
                          <td className="py-2.5 px-3 text-center">{studentCount}</td>
                          <td className="py-2.5 px-3 text-center">{subjectCount}</td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2 justify-center">
                              <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-[#1b7e3c] to-[#84d325] rounded-full transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs text-slate-600 font-medium">{pct}%</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center text-xs text-slate-600">
                            {validatedCount}/{studentCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
