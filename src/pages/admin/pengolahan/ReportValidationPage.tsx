import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import type { StudentReportRecord } from '../../../types';
import { DEFAULT_EXAM_COMPONENTS } from '../../../constants';
import { evaluateStudentReportCompleteness } from '../../../utils/reportValidationHelper';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';

export const ReportValidationPage: React.FC = () => {
  const { canAccessClass } = useAuth();
  const {
    activePeriod,
    classes,
    students,
    subjects,
    subjectGrades,
    reportRecords,
    examSettings,
    layoutSettings,
    refresh,
  } = useAppData();

  const visibleClasses = useMemo(
    () => classes.filter((c) => c.is_active && canAccessClass(c.id)),
    [classes, canAccessClass]
  );

  const [selectedClassId, setSelectedClassId] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { sortKey, sortDir, toggleSort } = useTableSort<
    'nis' | 'full_name' | 'gender' | 'grades' | 'targets' | 'homeroom' | 'decision' | 'completeness' | 'validated'
  >('full_name', 'asc');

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
    () => subjects.filter((s) => s.class_id === selectedClassId && s.is_active),
    [subjects, selectedClassId]
  );

  const periodGrades = useMemo(
    () =>
      subjectGrades.filter(
        (g) => g.period_id === activePeriod?.id && g.class_id === selectedClassId
      ),
    [subjectGrades, activePeriod?.id, selectedClassId]
  );

  const periodRecords = useMemo(
    () =>
      reportRecords.filter(
        (r) => r.period_id === activePeriod?.id && r.class_id === selectedClassId
      ),
    [reportRecords, activePeriod?.id, selectedClassId]
  );

  const activeExamComponents = useMemo(
    () => (examSettings?.components ?? DEFAULT_EXAM_COMPONENTS).filter((c) => c.active),
    [examSettings?.components]
  );

  const evaluations = useMemo(
    () =>
      activeStudents.map((st) =>
        evaluateStudentReportCompleteness(
          st,
          classSubjects,
          periodGrades,
          periodRecords,
          activePeriod,
          {
            activeComponents: activeExamComponents,
            targetAspectsConfig: layoutSettings?.target_aspects_config,
          }
        )
      ),
    [
      activeStudents,
      classSubjects,
      periodGrades,
      periodRecords,
      activePeriod,
      activeExamComponents,
      layoutSettings?.target_aspects_config,
    ]
  );

  const toggleValidation = async (studentId: string, nextValue: boolean) => {
    if (!activePeriod || !selectedClassId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const existing = periodRecords.find((r) => r.student_id === studentId);
      const payload: Partial<StudentReportRecord> = {
        period_id: activePeriod.id,
        class_id: selectedClassId,
        student_id: studentId,
        target_kitab_status: existing?.target_kitab_status ?? null,
        target_kitab_note: existing?.target_kitab_note ?? null,
        target_hafalan_progress: existing?.target_hafalan_progress ?? null,
        target_hafalan_note: existing?.target_hafalan_note ?? null,
        target_security_has_violation: existing?.target_security_has_violation ?? false,
        target_security_resolved: existing?.target_security_resolved ?? true,
        target_security_note: existing?.target_security_note ?? null,
        target_attendance_sakit: existing?.target_attendance_sakit ?? 0,
        target_attendance_izin: existing?.target_attendance_izin ?? 0,
        target_attendance_alpa: existing?.target_attendance_alpa ?? 0,
        target_discipline_note: existing?.target_discipline_note ?? null,
        homeroom_note: existing?.homeroom_note ?? null,
        homeroom_note_color: existing?.homeroom_note_color ?? null,
        homeroom_note_bold: existing?.homeroom_note_bold ?? false,
        homeroom_note_italic: existing?.homeroom_note_italic ?? false,
        promotion_decision: existing?.promotion_decision ?? null,
        release_status_code: existing?.release_status_code ?? 'TERBIT',
        wa_sent_at: existing?.wa_sent_at ?? null,
        is_validated: nextValue,
      };
      await dataRepository.batchUpsert(
        'student_report_records',
        [payload],
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      await dataRepository.logActivity(
        'VALIDATE_REPORT',
        `${nextValue ? 'Memvalidasi' : 'Membatalkan validasi'} rapor santri ID ${studentId}.`
      );
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const validateAllComplete = async () => {
    if (!activePeriod || !selectedClassId) return;
    const ready = evaluations.filter((e) => e.isComplete && !e.isValidated);
    if (ready.length === 0) {
      setFeedback('Tidak ada santri berstatus Lengkap yang menunggu validasi.');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const payloads: Array<Partial<StudentReportRecord>> = ready.map((ev) => ({
        period_id: activePeriod.id,
        class_id: selectedClassId,
        student_id: ev.student.id,
        target_kitab_status: ev.record?.target_kitab_status ?? null,
        target_kitab_note: ev.record?.target_kitab_note ?? null,
        target_hafalan_progress: ev.record?.target_hafalan_progress ?? null,
        target_hafalan_note: ev.record?.target_hafalan_note ?? null,
        target_security_has_violation: ev.record?.target_security_has_violation ?? false,
        target_security_resolved: ev.record?.target_security_resolved ?? true,
        target_security_note: ev.record?.target_security_note ?? null,
        target_attendance_sakit: ev.record?.target_attendance_sakit ?? 0,
        target_attendance_izin: ev.record?.target_attendance_izin ?? 0,
        target_attendance_alpa: ev.record?.target_attendance_alpa ?? 0,
        target_discipline_note: ev.record?.target_discipline_note ?? null,
        homeroom_note: ev.record?.homeroom_note ?? null,
        homeroom_note_color: ev.record?.homeroom_note_color ?? null,
        homeroom_note_bold: ev.record?.homeroom_note_bold ?? false,
        homeroom_note_italic: ev.record?.homeroom_note_italic ?? false,
        promotion_decision: ev.record?.promotion_decision ?? null,
        release_status_code: ev.record?.release_status_code ?? 'TERBIT',
        wa_sent_at: ev.record?.wa_sent_at ?? null,
        is_validated: true,
      }));
      await dataRepository.batchUpsert(
        'student_report_records',
        payloads,
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      const clsName = classes.find((c) => c.id === selectedClassId)?.name ?? selectedClassId;
      await dataRepository.logActivity(
        'VALIDATE_REPORT',
        `Validasi massal ${ready.length} rapor lengkap di kelas ${clsName}.`
      );
      setFeedback(`${ready.length} santri dengan data lengkap berhasil ditandai TERVALIDASI.`);
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const validatedCount = evaluations.filter((e) => e.isValidated).length;
  const completeCount = evaluations.filter((e) => e.isComplete).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-whi-primary" />
            <span>Validasi Data & Kelayakan Rapor</span>
          </h1>
          <p className="text-sm text-slate-500">
            Pemeriksaan kelengkapan nilai mapel, Aspek Target, Catatan
            {activePeriod?.semester === '2' ? ', serta Keputusan Kenaikan/Kelulusan (Smt 2)' : ''}.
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
            disabled={saving}
            onClick={validateAllComplete}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Validasi Semua yang Lengkap</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-emerald-100 p-4">
          <p className="text-xs text-slate-500">Total Santri Aktif</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{evaluations.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-emerald-100 p-4">
          <p className="text-xs text-slate-500">Data Lengkap Siap Validasi</p>
          <p className="text-2xl font-bold text-whi-primary mt-1">{completeCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-emerald-100 p-4">
          <p className="text-xs text-slate-500">Sudah TERVALIDASI</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{validatedCount}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-emerald-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-3">
                  <SortableHeader label="NIS" active={sortKey === 'nis'} dir={sortDir} onClick={() => toggleSort('nis')} />
                </th>
                <th className="py-3 px-3">
                  <SortableHeader label="Nama Santri" active={sortKey === 'full_name'} dir={sortDir} onClick={() => toggleSort('full_name')} />
                </th>
                <th className="py-3 px-3 text-center">
                  <SortableHeader label="L/P" active={sortKey === 'gender'} dir={sortDir} onClick={() => toggleSort('gender')} className="mx-auto" />
                </th>
                <th className="py-3 px-3 text-center">
                  <SortableHeader label="Nilai Mapel" active={sortKey === 'grades'} dir={sortDir} onClick={() => toggleSort('grades')} />
                </th>
                <th className="py-3 px-3 text-center">
                  <SortableHeader label="Target" active={sortKey === 'targets'} dir={sortDir} onClick={() => toggleSort('targets')} />
                </th>
                <th className="py-3 px-3 text-center">
                  <SortableHeader label="Catatan Wali" active={sortKey === 'homeroom'} dir={sortDir} onClick={() => toggleSort('homeroom')} />
                </th>
                {activePeriod?.semester === '2' && (
                  <th className="py-3 px-3 text-center">
                    <SortableHeader label="Kenaikan/Lulus" active={sortKey === 'decision'} dir={sortDir} onClick={() => toggleSort('decision')} />
                  </th>
                )}
                <th className="py-3 px-3">
                  <SortableHeader label="Kelengkapan" active={sortKey === 'completeness'} dir={sortDir} onClick={() => toggleSort('completeness')} />
                </th>
                <th className="py-3 px-3 text-right">
                  <SortableHeader label="Status Validasi" active={sortKey === 'validated'} dir={sortDir} onClick={() => toggleSort('validated')} />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {evaluations.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Belum ada santri aktif di kelas ini.
                  </td>
                </tr>
              ) : (
                sortRowsBy(evaluations, sortDir, (ev) => {
                  if (sortKey === 'nis') return ev.student.nis;
                  if (sortKey === 'gender') return ev.student.gender;
                  if (sortKey === 'grades') return ev.filledSubjectsCount;
                  if (sortKey === 'targets') return ev.hasTargetAspects ? 1 : 0;
                  if (sortKey === 'homeroom') return ev.hasHomeroomNote ? 1 : 0;
                  if (sortKey === 'decision') return ev.hasPromotionDecision ? 1 : 0;
                  if (sortKey === 'completeness') return ev.isComplete ? 1 : 0;
                  if (sortKey === 'validated') return ev.record?.is_validated ? 1 : 0;
                  return ev.student.full_name;
                }).map((ev) => (
                  <tr key={ev.student.id} className="hover:bg-whi-soft/30">
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                      {ev.student.nis}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {ev.student.full_name}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                          ev.student.gender === 'L'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-pink-50 text-pink-700'
                        }`}
                      >
                        {ev.student.gender}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center text-xs">
                      <span
                        className={`font-semibold ${
                          ev.totalActiveSubjects > 0 &&
                          ev.filledSubjectsCount === ev.totalActiveSubjects
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {ev.filledSubjectsCount}/{ev.totalActiveSubjects}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center text-xs">
                      {ev.hasTargetAspects ? '✅' : '⚠️'}
                    </td>
                    <td className="py-2.5 px-3 text-center text-xs">
                      {ev.hasHomeroomNote ? '✅' : '⚠️'}
                    </td>
                    {activePeriod?.semester === '2' && (
                      <td className="py-2.5 px-3 text-center text-xs">
                        {ev.hasPromotionDecision ? '✅' : '⚠️'}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-xs">
                      {ev.isComplete ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Lengkap
                        </span>
                      ) : (
                        <div className="text-amber-700">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" /> Belum Lengkap
                          </span>
                          <p className="text-[11px] text-slate-500">
                            {ev.missingReasons.join(', ')}{' '}
                            <Link
                              to={`/admin/input-nilai/${selectedClassId}`}
                              className="text-whi-primary hover:underline font-medium"
                            >
                              (Lengkapi)
                            </Link>
                          </p>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => toggleValidation(ev.student.id, !ev.isValidated)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                          ev.isValidated
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-700 hover:bg-whi-soft'
                        }`}
                      >
                        {ev.isValidated ? 'TERVALIDASI' : 'Tandai Valid'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
