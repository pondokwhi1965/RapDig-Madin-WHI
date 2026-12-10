import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  FileDown,
  FileSpreadsheet,
  FileUp,
  Search,
  Settings2,
} from 'lucide-react';
import {
  DEFAULT_EXAM_COMPONENTS,
  DEFAULT_PREDICATE_RULES,
} from '../../../constants';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import { EcoModal } from '../../../components/shared/EcoModal';
import { SortableHeader } from '../../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../../hooks/useTableSort';
import {
  exportExamCardsToSpreadsheet,
  parseExamCardsImportFile,
  type ExamCardImportPreviewRow,
} from '../../../utils/excelHelper';
import { calculateFinalScore, resolvePredicate } from '../../../utils/gradeCalculator';
import type { Student, StudentReportRecord } from '../../../types';

export const ExamCardPage: React.FC = () => {
  const { canAccessClass } = useAuth();
  const {
    activePeriod,
    classes,
    students,
    reportRecords,
    subjectGrades,
    allExamSettings,
    examSettings: fallbackExamSettings,
    refresh,
  } = useAppData();

  const currentPeriodSetting =
    allExamSettings.find((e) => e.period_id === activePeriod?.id) ?? null;
  const effectiveExamSettings = currentPeriodSetting ?? fallbackExamSettings;

  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [filterGender, setFilterGender] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'TAKEN' | 'UNTAKEN'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cardNumberDrafts, setCardNumberDrafts] = useState<Record<string, string>>({});
  const importInputRef = useRef<HTMLInputElement>(null);
  const [showIoModal, setShowIoModal] = useState(false);
  const [importPreview, setImportPreview] = useState<ExamCardImportPreviewRow[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { sortKey, sortDir, toggleSort } = useTableSort<
    'taken' | 'nis' | 'full_name' | 'gender' | 'class_name' | 'card_number' | 'status'
  >('full_name', 'asc');

  const visibleClasses = useMemo(
    () =>
      [...classes]
        .filter((c) => c.is_active && canAccessClass(c.id))
        .sort((a, b) => a.sort_order - b.sort_order),
    [classes, canAccessClass]
  );
  const classNameMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.name])),
    [classes]
  );

  const recordMap = useMemo(() => {
    const map = new Map<string, StudentReportRecord>();
    for (const r of reportRecords) {
      if (r.period_id === activePeriod?.id) {
        map.set(r.student_id, r);
      }
    }
    return map;
  }, [reportRecords, activePeriod?.id]);

  const activeStudents = useMemo(
    () =>
      students.filter(
        (s) => s.active_status === 'AKTIF' && canAccessClass(s.class_id)
      ),
    [students, canAccessClass]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeStudents.filter((st) => {
      if (selectedClassId !== 'ALL' && st.class_id !== selectedClassId) return false;
      if (filterGender !== 'ALL' && st.gender !== filterGender) return false;
      const isTaken = Boolean(recordMap.get(st.id)?.exam_card_taken);
      if (filterStatus === 'TAKEN' && !isTaken) return false;
      if (filterStatus === 'UNTAKEN' && isTaken) return false;
      if (q) {
        const cardNo = (recordMap.get(st.id)?.exam_card_number ?? '').toLowerCase();
        const hit =
          st.full_name.toLowerCase().includes(q) ||
          st.nis.toLowerCase().includes(q) ||
          cardNo.includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [activeStudents, selectedClassId, filterGender, filterStatus, search, recordMap]);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const st of activeStudents) {
      next[st.id] = recordMap.get(st.id)?.exam_card_number ?? '';
    }
    setCardNumberDrafts(next);
  }, [activeStudents, recordMap]);

  const sortedStudents = useMemo(
    () =>
      sortRowsBy(filteredStudents, sortDir, (st) => {
        const rec = recordMap.get(st.id);
        const isTaken = rec?.exam_card_taken ? 1 : 0;
        if (sortKey === 'taken' || sortKey === 'status') return isTaken;
        if (sortKey === 'nis') return st.nis;
        if (sortKey === 'gender') return st.gender;
        if (sortKey === 'class_name') return classNameMap.get(st.class_id) ?? '';
        if (sortKey === 'card_number') return rec?.exam_card_number ?? '';
        return st.full_name;
      }),
    [filteredStudents, sortDir, sortKey, recordMap, classNameMap]
  );

  const totalTakenCount = useMemo(
    () => activeStudents.filter((s) => Boolean(recordMap.get(s.id)?.exam_card_taken)).length,
    [activeStudents, recordMap]
  );

  const showInReport = Boolean(effectiveExamSettings?.show_exam_card_in_report);
  const takenCardReportMode = effectiveExamSettings?.taken_card_report_mode ?? 'SHOW_NUMBER';
  const showUncollectedLabel = Boolean(effectiveExamSettings?.show_uncollected_card_label);

  const handleSetTakenReportMode = async (mode: 'SHOW_NUMBER' | 'HIDE_STATUS') => {
    if (!activePeriod) return;
    setError(null);
    setFeedback(null);
    try {
      if (currentPeriodSetting) {
        await dataRepository.update('exam_settings', currentPeriodSetting.id, {
          taken_card_report_mode: mode,
        });
      } else {
        await dataRepository.create('exam_settings', {
          period_id: activePeriod.id,
          calculation_mode: fallbackExamSettings?.calculation_mode ?? 'AVERAGE',
          components: fallbackExamSettings?.components ?? DEFAULT_EXAM_COMPONENTS,
          predicate_rules: fallbackExamSettings?.predicate_rules ?? DEFAULT_PREDICATE_RULES,
          show_components_in_transcript: fallbackExamSettings?.show_components_in_transcript ?? true,
          subject_display_mode: fallbackExamSettings?.subject_display_mode ?? 'BOTH',
          red_score_threshold: fallbackExamSettings?.red_score_threshold ?? 50,
          enable_score_visibility_control: fallbackExamSettings?.enable_score_visibility_control ?? false,
          hidden_score_color: fallbackExamSettings?.hidden_score_color ?? 'GRAY',
          hidden_score_display: fallbackExamSettings?.hidden_score_display ?? 'DASH',
          hidden_score_calculation: fallbackExamSettings?.hidden_score_calculation ?? 'INCLUDE',
          uncollected_card_hidden_components:
            fallbackExamSettings?.uncollected_card_hidden_components ?? [],
          show_exam_card_in_report: fallbackExamSettings?.show_exam_card_in_report ?? false,
          taken_card_report_mode: mode,
          show_uncollected_card_label: fallbackExamSettings?.show_uncollected_card_label ?? false,
        });
      }
      await refresh();
      setFeedback(
        mode === 'SHOW_NUMBER'
          ? 'Diatur: Tampilkan Nomor Ujian di rapor jika sudah mengambil kartu.'
          : 'Diatur: Tidak tampilkan status kartu di rapor jika sudah mengambil kartu.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan kartu ujian.');
    }
  };

  const handleToggleSetting = async (
    field: 'show_exam_card_in_report' | 'show_uncollected_card_label',
    label: string
  ) => {
    if (!activePeriod) return;
    setError(null);
    setFeedback(null);
    const nextVal = !Boolean(effectiveExamSettings?.[field]);
    try {
      if (currentPeriodSetting) {
        await dataRepository.update('exam_settings', currentPeriodSetting.id, {
          [field]: nextVal,
        });
      } else {
        await dataRepository.create('exam_settings', {
          period_id: activePeriod.id,
          calculation_mode: fallbackExamSettings?.calculation_mode ?? 'AVERAGE',
          components: fallbackExamSettings?.components ?? DEFAULT_EXAM_COMPONENTS,
          predicate_rules: fallbackExamSettings?.predicate_rules ?? DEFAULT_PREDICATE_RULES,
          show_components_in_transcript: fallbackExamSettings?.show_components_in_transcript ?? true,
          subject_display_mode: fallbackExamSettings?.subject_display_mode ?? 'BOTH',
          red_score_threshold: fallbackExamSettings?.red_score_threshold ?? 50,
          enable_score_visibility_control: fallbackExamSettings?.enable_score_visibility_control ?? false,
          hidden_score_color: fallbackExamSettings?.hidden_score_color ?? 'GRAY',
          hidden_score_display: fallbackExamSettings?.hidden_score_display ?? 'DASH',
          hidden_score_calculation: fallbackExamSettings?.hidden_score_calculation ?? 'INCLUDE',
          uncollected_card_hidden_components:
            fallbackExamSettings?.uncollected_card_hidden_components ?? [],
          show_exam_card_in_report: fallbackExamSettings?.show_exam_card_in_report ?? false,
          taken_card_report_mode: fallbackExamSettings?.taken_card_report_mode ?? 'SHOW_NUMBER',
          show_uncollected_card_label: fallbackExamSettings?.show_uncollected_card_label ?? false,
          [field]: nextVal,
        });
      }
      await dataRepository.logActivity(
        'UPDATE_EXAM_CARD_SETTINGS',
        `${nextVal ? 'Mengaktifkan' : 'Menonaktifkan'} ${label}.`
      );
      await refresh();
      setFeedback(`Pengaturan "${label}" berhasil ${nextVal ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan kartu ujian.');
    }
  };

  const buildRecordPayload = (
    st: Student,
    existing: StudentReportRecord | undefined,
    taken: boolean,
    cardNumberOverride?: string | null
  ): Partial<StudentReportRecord> => ({
    period_id: activePeriod!.id,
    class_id: st.class_id,
    student_id: st.id,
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
    custom_target_values: existing?.custom_target_values ?? {},
    homeroom_note: existing?.homeroom_note ?? null,
    homeroom_note_color: existing?.homeroom_note_color ?? null,
    homeroom_note_bold: existing?.homeroom_note_bold ?? false,
    homeroom_note_italic: existing?.homeroom_note_italic ?? false,
    promotion_decision: existing?.promotion_decision ?? null,
    is_validated: existing?.is_validated ?? false,
    exam_card_taken: taken,
    exam_card_number:
      cardNumberOverride !== undefined
        ? cardNumberOverride
        : (existing?.exam_card_number ?? null),
    release_status_code: existing?.release_status_code ?? 'TERBIT',
    wa_sent_at: existing?.wa_sent_at ?? null,
  });

  const recalculateGradesForStudents = async (
    studentIds: string[],
    takenAfter: boolean
  ) => {
    if (!activePeriod || !effectiveExamSettings) return;
    const calcMode = effectiveExamSettings.hidden_score_calculation ?? 'INCLUDE';
    const cardHidden = effectiveExamSettings.uncollected_card_hidden_components ?? [];
    if (calcMode === 'INCLUDE' || cardHidden.length === 0) return;

    const studentSet = new Set(studentIds);
    const affectedGrades = subjectGrades.filter(
      (g) => g.period_id === activePeriod.id && studentSet.has(g.student_id)
    );
    if (affectedGrades.length === 0) return;

    const hideAll = cardHidden.includes('ALL');
    const updatedPayloads = affectedGrades.map((g) => {
      const mergedHidden: Record<string, boolean> = { ...(g.hidden_components ?? {}) };
      if (!takenAfter) {
        for (const comp of effectiveExamSettings.components) {
          if (comp.active && (hideAll || cardHidden.includes(comp.code))) {
            mergedHidden[comp.code] = true;
          }
        }
      }
      const finalScore = calculateFinalScore(
        g.component_scores,
        effectiveExamSettings.components,
        effectiveExamSettings.calculation_mode,
        {
          hiddenComponents: mergedHidden,
          hiddenCalculation: calcMode,
        }
      );
      const { predicate, description } = resolvePredicate(
        finalScore,
        effectiveExamSettings.predicate_rules
      );
      return {
        ...g,
        final_score: finalScore,
        predicate,
        description,
      };
    });

    await dataRepository.batchUpsert(
      'subject_grades',
      updatedPayloads,
      (ex, inc) =>
        ex.period_id === inc.period_id &&
        ex.student_id === inc.student_id &&
        ex.subject_id === inc.subject_id
    );
  };

  const handleToggleStudentCard = async (st: Student) => {
    if (!activePeriod) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const existing = recordMap.get(st.id);
      const nextTaken = !Boolean(existing?.exam_card_taken);
      const payload = buildRecordPayload(st, existing, nextTaken);
      await dataRepository.batchUpsert(
        'student_report_records',
        [payload],
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      await recalculateGradesForStudents([st.id], nextTaken);
      await dataRepository.logActivity(
        'UPDATE_EXAM_CARD_STATUS',
        `Mengubah status kartu ujian ${st.full_name} (${st.nis}) menjadi "${
          nextTaken ? 'Sudah Mengambil Kartu Ujian' : 'Belum Mengambil Kartu Ujian'
        }".`
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status kartu ujian.');
    } finally {
      setSaving(false);
    }
  };

  const selectedVisibleStudents = useMemo(
    () => sortedStudents.filter((st) => selectedIds.includes(st.id)),
    [sortedStudents, selectedIds]
  );
  const targetStudents =
    selectedVisibleStudents.length > 0 ? selectedVisibleStudents : sortedStudents;
  const allVisibleSelected =
    sortedStudents.length > 0 && sortedStudents.every((st) => selectedIds.includes(st.id));

  const toggleSelectOne = (studentId: string) => {
    setSelectedIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = sortedStudents.map((st) => st.id);
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBulkSetStatus = async (taken: boolean) => {
    if (!activePeriod || targetStudents.length === 0) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payloads = targetStudents.map((st) =>
        buildRecordPayload(st, recordMap.get(st.id), taken)
      );
      await dataRepository.batchUpsert(
        'student_report_records',
        payloads,
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      await recalculateGradesForStudents(
        targetStudents.map((st) => st.id),
        taken
      );
      await dataRepository.logActivity(
        'BULK_UPDATE_EXAM_CARD_STATUS',
        `Menandai ${targetStudents.length} santri sebagai "${
          taken ? 'Sudah Mengambil Kartu Ujian' : 'Belum Mengambil Kartu Ujian'
        }".`
      );
      await refresh();
      setSelectedIds([]);
      setFeedback(
        `${targetStudents.length} santri berhasil ditandai "${
          taken ? 'Sudah Mengambil Kartu Ujian' : 'Belum Mengambil Kartu Ujian'
        }".`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan status kartu ujian massal.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCardNumber = async (st: Student) => {
    if (!activePeriod) return;
    const existing = recordMap.get(st.id);
    const currentSaved = (existing?.exam_card_number ?? '').trim();
    const draftVal = (cardNumberDrafts[st.id] ?? '').trim();
    if (draftVal === currentSaved) return;

    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = buildRecordPayload(
        st,
        existing,
        Boolean(existing?.exam_card_taken),
        draftVal || null
      );
      await dataRepository.batchUpsert(
        'student_report_records',
        [payload],
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      await dataRepository.logActivity(
        'UPDATE_EXAM_CARD_NUMBER',
        `Memperbarui nomor ujian ${st.full_name} (${st.nis}) menjadi "${draftVal || '-'}".`
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan nomor ujian.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportExamCards = (format: 'xlsx' | 'csv') => {
    exportExamCardsToSpreadsheet(
      sortedStudents.map((st) => {
        const rec = recordMap.get(st.id);
        return {
          student: st,
          className: classNameMap.get(st.class_id) ?? '',
          examCardNumber: rec?.exam_card_number ?? '',
          examCardTaken: Boolean(rec?.exam_card_taken),
        };
      }),
      format
    );
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFeedback(null);
    try {
      const rows = await parseExamCardsImportFile(file, activeStudents);
      if (rows.length === 0) {
        setError('File tidak berisi baris data yang dapat dibaca. Gunakan template hasil Ekspor.');
      } else {
        setImportPreview(rows);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file impor kartu ujian.');
    }
    e.target.value = '';
  };

  const handleCommitImport = async () => {
    if (!activePeriod || !importPreview) return;
    const validRows = importPreview.filter((r) => r.validToImport && r.studentId);
    if (validRows.length === 0) return;

    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const studentMap = new Map(activeStudents.map((s) => [s.id, s]));
      const payloads: Array<Partial<StudentReportRecord>> = [];
      const takenTrueIds: string[] = [];
      const takenFalseIds: string[] = [];

      for (const row of validRows) {
        const st = studentMap.get(row.studentId!);
        if (!st) continue;
        const existing = recordMap.get(st.id);
        const nextTaken =
          row.examCardTaken !== null ? row.examCardTaken : Boolean(existing?.exam_card_taken);
        const nextCardNumber =
          row.examCardNumber !== null
            ? row.examCardNumber || null
            : (existing?.exam_card_number ?? null);

        payloads.push(buildRecordPayload(st, existing, nextTaken, nextCardNumber));
        if (nextTaken !== Boolean(existing?.exam_card_taken)) {
          if (nextTaken) takenTrueIds.push(st.id);
          else takenFalseIds.push(st.id);
        }
      }

      await dataRepository.batchUpsert(
        'student_report_records',
        payloads,
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );
      if (takenTrueIds.length > 0) {
        await recalculateGradesForStudents(takenTrueIds, true);
      }
      if (takenFalseIds.length > 0) {
        await recalculateGradesForStudents(takenFalseIds, false);
      }
      await dataRepository.logActivity(
        'IMPORT_EXAM_CARDS',
        `Mengimpor ${payloads.length} data nomor ujian / status kartu ujian santri.`
      );
      setImportPreview(null);
      await refresh();
      setFeedback(`Berhasil mengimpor ${payloads.length} data nomor ujian & status kartu ujian.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil impor kartu ujian.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-whi-primary" />
            <span>Pengambilan Kartu Ujian</span>
          </h1>
          <p className="text-sm text-slate-500">
            Pantau status pengambilan kartu ujian santri pada periode{' '}
            <strong>
              {activePeriod
                ? `TP ${activePeriod.academic_year} Semester ${activePeriod.semester}`
                : '-'}
            </strong>
            . ({totalTakenCount}/{activeStudents.length} sudah mengambil)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              setShowIoModal(false);
              void handleImportFileChange(e);
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => setShowIoModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#1b7e3c]/40 bg-white hover:bg-[#e8f4e8] text-[#0f4624] text-xs sm:text-sm font-semibold shadow-2xs transition-all duration-200 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#1b7e3c]" />
            <span>Impor / Ekspor</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {feedback}
        </div>
      )}

      {/* Pengaturan Kartu Ujian */}
      <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs space-y-2.5">
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Settings2 className="w-4 h-4 text-whi-primary" />
          <span>Pengaturan Pengambilan Kartu Ujian</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-emerald-50/40">
            <input
              type="checkbox"
              checked={showInReport}
              onChange={() =>
                handleToggleSetting(
                  'show_exam_card_in_report',
                  'Tampilkan Status Pengambilan Kartu di Rapor'
                )
              }
              className="mt-0.5 accent-whi-primary w-4 h-4"
            />
            <div>
              <div className="text-xs sm:text-sm font-semibold text-slate-800">
                Tampilkan Status Pengambilan Kartu di Rapor
              </div>
              <p className="text-[11px] text-slate-500">
                Jika dicentang, keterangan Sudah/Belum Mengambil Kartu Ujian akan ikut tercetak pada rapor santri.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-emerald-50/40">
            <input
              type="checkbox"
              checked={showUncollectedLabel}
              onChange={() =>
                handleToggleSetting(
                  'show_uncollected_card_label',
                  'Tampilkan Label Belum Mengambil Kartu di Input Nilai & Target'
                )
              }
              className="mt-0.5 accent-whi-primary w-4 h-4"
            />
            <div>
              <div className="text-xs sm:text-sm font-semibold text-slate-800">
                Tampilkan Label pada Nama Santri yang Belum Mengambil Kartu
              </div>
              <p className="text-[11px] text-slate-500">
                Menampilkan label &quot;Belum Ambil Kartu&quot; di sebelah nama santri saat input nilai, aspek target, catatan wali, dan kenaikan/kelulusan.
              </p>
            </div>
          </label>
        </div>

        {showInReport && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 mr-1">
              Jika santri Sudah Mengambil Kartu (di Rapor):
            </span>
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                takenCardReportMode === 'SHOW_NUMBER'
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <input
                type="radio"
                name="takenCardReportModeCardPage"
                checked={takenCardReportMode === 'SHOW_NUMBER'}
                onChange={() => void handleSetTakenReportMode('SHOW_NUMBER')}
                className="accent-whi-primary"
              />
              <span>Tampilkan Nomor Ujian</span>
            </label>
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                takenCardReportMode === 'HIDE_STATUS'
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <input
                type="radio"
                name="takenCardReportModeCardPage"
                checked={takenCardReportMode === 'HIDE_STATUS'}
                onChange={() => void handleSetTakenReportMode('HIDE_STATUS')}
                className="accent-whi-primary"
              />
              <span>Tidak Tampilkan Status Kartu</span>
            </label>
          </div>
        )}
      </div>

      {/* Filter & Tabel Data Santri */}
      <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari Nama, NIS, atau Nomor Ujian..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
              />
            </div>

            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-white"
            >
              <option value="ALL">Semua Kelas ({activeStudents.length})</option>
              {visibleClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value as 'ALL' | 'L' | 'P')}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-white"
            >
              <option value="ALL">Semua Gender</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'ALL' | 'TAKEN' | 'UNTAKEN')}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="TAKEN">Sudah Mengambil Kartu Ujian</option>
              <option value="UNTAKEN">Belum Mengambil Kartu Ujian</option>
            </select>
          </div>

          {sortedStudents.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleBulkSetStatus(true)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {selectedVisibleStudents.length > 0
                  ? `Set Terpilih Sudah (${selectedVisibleStudents.length})`
                  : `Tandai Semua Sudah (${sortedStudents.length})`}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleBulkSetStatus(false)}
                className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold disabled:opacity-50"
              >
                {selectedVisibleStudents.length > 0
                  ? `Set Terpilih Belum (${selectedVisibleStudents.length})`
                  : `Tandai Semua Belum (${sortedStudents.length})`}
              </button>
              {selectedVisibleStudents.length > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold disabled:opacity-50"
                >
                  Batal Pilih
                </button>
              )}
            </div>
          )}
        </div>

        <div className="overflow-x-auto border border-slate-100 rounded-xl">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">
                  <input
                    type="checkbox"
                    disabled={saving || sortedStudents.length === 0}
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="accent-whi-primary w-4 h-4 cursor-pointer"
                    title="Pilih semua santri yang tampil untuk aksi massal"
                  />
                </th>
                <th className="py-2.5 px-3 w-28">
                  <SortableHeader
                    label="NIS"
                    active={sortKey === 'nis'}
                    dir={sortDir}
                    onClick={() => toggleSort('nis')}
                  />
                </th>
                <th className="py-2.5 px-3">
                  <SortableHeader
                    label="Nama"
                    active={sortKey === 'full_name'}
                    dir={sortDir}
                    onClick={() => toggleSort('full_name')}
                  />
                </th>
                <th className="py-2.5 px-3 text-center w-16">
                  <SortableHeader
                    label="L/P"
                    active={sortKey === 'gender'}
                    dir={sortDir}
                    onClick={() => toggleSort('gender')}
                    className="mx-auto"
                  />
                </th>
                <th className="py-2.5 px-3">
                  <SortableHeader
                    label="Kelas"
                    active={sortKey === 'class_name'}
                    dir={sortDir}
                    onClick={() => toggleSort('class_name')}
                  />
                </th>
                <th className="py-2.5 px-3">
                  <SortableHeader
                    label="Nomor Ujian"
                    active={sortKey === 'card_number'}
                    dir={sortDir}
                    onClick={() => toggleSort('card_number')}
                  />
                </th>
                <th className="py-2.5 px-3">
                  <SortableHeader
                    label="Status"
                    active={sortKey === 'status'}
                    dir={sortDir}
                    onClick={() => toggleSort('status')}
                  />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Tidak ada data santri aktif yang sesuai filter.
                  </td>
                </tr>
              ) : (
                sortedStudents.map((st) => {
                  const isTaken = Boolean(recordMap.get(st.id)?.exam_card_taken);
                  const isSelected = selectedIds.includes(st.id);
                  return (
                    <tr
                      key={st.id}
                      className={isSelected ? 'bg-whi-soft/50' : 'hover:bg-whi-soft/30'}
                    >
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          disabled={saving}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(st.id)}
                          className="accent-whi-primary w-4 h-4 cursor-pointer"
                          title="Pilih santri untuk aksi massal"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">{st.nis}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{st.full_name}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            st.gender === 'L'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-pink-50 text-pink-700'
                          }`}
                        >
                          {st.gender}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {classNameMap.get(st.class_id) ?? '—'}
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          disabled={saving}
                          value={cardNumberDrafts[st.id] ?? ''}
                          onChange={(e) =>
                            setCardNumberDrafts((prev) => ({
                              ...prev,
                              [st.id]: e.target.value,
                            }))
                          }
                          onBlur={() => void handleSaveCardNumber(st)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          placeholder="No. Ujian..."
                          className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-whi-primary disabled:opacity-50"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleStudentCard(st)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                            isTaken
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200'
                              : 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200'
                          }`}
                        >
                          {isTaken ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Sudah Mengambil Kartu Ujian</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5" />
                              <span>Belum Mengambil Kartu Ujian</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Pop-up Impor & Ekspor Nomor Ujian & Status */}
      <EcoModal
        open={showIoModal}
        onClose={() => setShowIoModal(false)}
        title="Impor & Ekspor Nomor Ujian & Status"
        subtitle={`Data yang tampil saat ini: ${sortedStudents.length} santri`}
        icon={<FileSpreadsheet className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
              Ekspor Data / Template ({sortedStudents.length} Santri)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={saving || sortedStudents.length === 0}
                onClick={() => handleExportExamCards('xlsx')}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" />
                <span>Unduh XLSX</span>
              </button>
              <button
                type="button"
                disabled={saving || sortedStudents.length === 0}
                onClick={() => handleExportExamCards('csv')}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold disabled:opacity-50"
              >
                <FileDown className="w-4 h-4 text-[#1b7e3c]" />
                <span>Unduh CSV</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
                Impor Massal (.XLSX / .CSV)
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                <FileUp className="w-4 h-4" />
                <span>Pilih File Excel / CSV</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-600">
              Gunakan file hasil ekspor di atas agar kolom NIS, Nomor Ujian, dan Status Kartu Ujian langsung sesuai.
            </p>
          </div>
        </div>
      </EcoModal>

      {/* Modal Pratinjau Impor Nomor Ujian & Status */}
      <EcoModal
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title="Pratinjau Impor Nomor Ujian & Status"
        subtitle={
          importPreview
            ? `Siap impor: ${importPreview.filter((r) => r.validToImport).length} • Bermasalah: ${
                importPreview.filter((r) => !r.validToImport).length
              }`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {importPreview && (
          <div className="space-y-4">
            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">Baris</th>
                    <th className="py-2 px-3">NIS</th>
                    <th className="py-2 px-3">Nama Santri</th>
                    <th className="py-2 px-3">Nomor Ujian</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importPreview.map((r) => (
                    <tr key={r.rowNumber} className={r.validToImport ? '' : 'bg-rose-50/60'}>
                      <td className="py-2 px-3">{r.rowNumber}</td>
                      <td className="py-2 px-3 font-mono">{r.nis}</td>
                      <td className="py-2 px-3 font-semibold">{r.studentName}</td>
                      <td className="py-2 px-3 font-mono">
                        {r.examCardNumber === null ? '(Tetap)' : r.examCardNumber || '—'}
                      </td>
                      <td className="py-2 px-3">
                        {r.examCardTaken === null
                          ? '(Tetap)'
                          : r.examCardTaken
                            ? 'Sudah Mengambil'
                            : 'Belum Mengambil'}
                      </td>
                      <td className="py-2 px-3">
                        {r.validToImport ? (
                          <span className="text-emerald-700 font-semibold">Siap Impor</span>
                        ) : (
                          <span className="text-rose-700">{r.errors.join(' ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  saving || importPreview.filter((r) => r.validToImport).length === 0
                }
                onClick={() => void handleCommitImport()}
                className="px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Hasil Impor'}
              </button>
            </div>
          </div>
        )}
      </EcoModal>
    </div>
  );
};
