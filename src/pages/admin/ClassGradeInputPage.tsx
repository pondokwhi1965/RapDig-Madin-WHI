import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Clock,
  Download,
  FileDown,
  FileSpreadsheet,
  FileUp,
  Lock,
  Search,
  Unlock,
  X,
} from 'lucide-react';
import {
  DEFAULT_EXAM_COMPONENTS,
  DEFAULT_PREDICATE_RULES,
  DEFAULT_TARGET_ASPECTS_CONFIG,
} from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext';
import { dataRepository } from '../../repositories';
import { EcoModal } from '../../components/shared/EcoModal';
import type { StudentReportRecord, SubjectGrade } from '../../types';
import {
  exportClassGradesToSpreadsheet,
  exportSimpleStudentTextSpreadsheet,
  exportTargetAspectsToSpreadsheet,
  formatSubjectDisplayName,
  parseClassGradesImportFile,
  parseSimpleStudentTextImportFile,
  parseTargetAspectsImportFile,
  type GradeImportParseResult,
  type SimpleTextImportPreviewRow,
  type TargetImportPreviewRow,
} from '../../utils/excelHelper';
import { calculateFinalScore, resolvePredicate } from '../../utils/gradeCalculator';
import {
  formatCutOffCountdown,
  getCutOffRemainingMs,
  isCutOffLocked,
} from '../../utils/cutoffHelper';
import { classifyStudentsResidu } from '../../utils/validators';
import { SortableHeader } from '../../components/shared/SortableHeader';
import { sortRowsBy, useTableSort } from '../../hooks/useTableSort';
import { isUnitApproverRole } from '../../utils/roleHelper';

type GradeTab = 'grades' | 'targets' | 'homeroom' | 'decision';

interface TargetDraft {
  target_kitab_status: string;
  target_kitab_note: string;
  target_hafalan_score: string;
  target_hafalan_progress: string;
  target_hafalan_note: string;
  target_security_has_violation: boolean;
  target_security_resolved: boolean;
  target_security_note: string;
  target_attendance_sakit: number;
  target_attendance_izin: number;
  target_attendance_alpa: number;
  target_discipline_note: string;
  target_tashih_score: string;
  target_tashih_note: string;
  custom_target_values: Record<string, string>;
}

const DEFAULT_TARGET_DRAFT: TargetDraft = {
  target_kitab_status: 'LENGKAP',
  target_kitab_note: '',
  target_hafalan_score: '',
  target_hafalan_progress: '',
  target_hafalan_note: '',
  target_security_has_violation: false,
  target_security_resolved: true,
  target_security_note: '',
  target_attendance_sakit: 0,
  target_attendance_izin: 0,
  target_attendance_alpa: 0,
  target_discipline_note: '',
  target_tashih_score: '',
  target_tashih_note: '',
  custom_target_values: {},
};

export const ClassGradeInputPage: React.FC<{ mode?: GradeTab }> = ({ mode }) => {
  const { classId } = useParams<{ classId: string }>();
  const { user, role } = useAuth();
  const {
    activePeriod,
    classes,
    students,
    subjects,
    examSettings,
    subjectGrades,
    reportRecords,
    layoutSettings,
    gradeLocks,
    appSettings,
    refresh,
    refreshEntities,
  } = useAppData();
  const { setGuard, confirmIfDirty } = useUnsavedChanges();
  const [dirtyTabs, setDirtyTabs] = useState<{
    grades: boolean;
    targets: boolean;
    homeroom: boolean;
  }>({ grades: false, targets: false, homeroom: false });
  const markTabDirty = useCallback((tab: 'grades' | 'targets' | 'homeroom') => {
    setDirtyTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
  }, []);
  const saveHandlersRef = useRef<{
    grades: () => Promise<boolean>;
    targets: () => Promise<boolean>;
    homeroom: () => Promise<boolean>;
  }>({
    grades: async () => true,
    targets: async () => true,
    homeroom: async () => true,
  });

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!appSettings?.cutoff_deadline_at || appSettings?.cutoff_locked) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [appSettings?.cutoff_deadline_at, appSettings?.cutoff_locked]);

  const cutOffLocked = isCutOffLocked(appSettings, nowMs);
  const cutOffRemainingMs = getCutOffRemainingMs(appSettings, nowMs);

  const residuIds = useMemo(() => classifyStudentsResidu(students).allResiduIds, [students]);

  const currentClass = classes.find((c) => c.id === classId) ?? null;
  const isSemester2 = activePeriod?.semester === '2';

  const [studentSearch, setStudentSearch] = useState('');
  const [selectedTargetAspectKey, setSelectedTargetAspectKey] = useState<string>('ALL');

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.class_id === classId && s.active_status === 'AKTIF')
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, classId]
  );

  const filteredActiveStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return activeStudents;
    return activeStudents.filter(
      (s) => s.full_name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
    );
  }, [activeStudents, studentSearch]);

  const classSubjects = useMemo(
    () =>
      subjects
        .filter((s) => s.class_id === classId && s.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [subjects, classId]
  );

  const effectiveExamSettings = useMemo(
    () =>
      examSettings ?? {
        id: 'fallback',
        period_id: activePeriod?.id ?? '',
        calculation_mode: 'AVERAGE' as const,
        components: DEFAULT_EXAM_COMPONENTS,
        predicate_rules: DEFAULT_PREDICATE_RULES,
        created_at: '',
        updated_at: '',
      },
    [examSettings, activePeriod?.id]
  );

  const activeComponents = useMemo(
    () =>
      [...effectiveExamSettings.components]
        .filter((c) => c.active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [effectiveExamSettings]
  );

  const targetAspectOrder = useMemo(
    () =>
      [...(layoutSettings?.target_aspects_config ?? DEFAULT_TARGET_ASPECTS_CONFIG)].sort(
        (a, b) => a.sort_order - b.sort_order
      ),
    [layoutSettings]
  );

  const [activeTab, setActiveTab] = useState<GradeTab>(mode ?? 'grades');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [bulkExamCode, setBulkExamCode] = useState<string>('');
  const [bulkExamScore, setBulkExamScore] = useState<string>('');

  const selectedSubject = useMemo(
    () => classSubjects.find((s) => s.id === selectedSubjectId) ?? null,
    [classSubjects, selectedSubjectId]
  );

  // Draft Tab 1: studentId -> { componentCode: number | null }
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, Record<string, number | null>>>({});
  // studentId -> { componentCode: boolean (true = disembunyikan) }
  const [hiddenDrafts, setHiddenDrafts] = useState<Record<string, Record<string, boolean>>>({});
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [visSelectedCompCodes, setVisSelectedCompCodes] = useState<string[]>([]);
  const [visSelectedStudentIds, setVisSelectedStudentIds] = useState<string[]>([]);
  const [visStudentSearch, setVisStudentSearch] = useState('');
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);
  const {
    sortKey: gradeSortKey,
    sortDir: gradeSortDir,
    toggleSort: toggleGradeSort,
  } = useTableSort<string>('full_name', 'asc');

  // Multi-subject export selection & import preview
  const [exportSubjectIds, setExportSubjectIds] = useState<string[]>([]);
  const [showExportPanel, setShowExportPanel] = useState(false);
  const gradeFileInputRef = useRef<HTMLInputElement>(null);
  const [gradeImportPreview, setGradeImportPreview] = useState<GradeImportParseResult | null>(null);

  // Draft Tab 2: studentId -> TargetDraft
  const [targetDrafts, setTargetDrafts] = useState<Record<string, TargetDraft>>({});

  // Draft Tab 3: studentId -> string & style
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [noteStyleDrafts, setNoteStyleDrafts] = useState<
    Record<string, { color: string; bold: boolean; italic: boolean }>
  >({});
  const [bulkNoteColor, setBulkNoteColor] = useState('#1e293b');
  const [bulkNoteBold, setBulkNoteBold] = useState(false);
  const [bulkNoteItalic, setBulkNoteItalic] = useState(false);

  // Draft Tab 4: studentId -> string
  const [decisionDrafts, setDecisionDrafts] = useState<Record<string, string>>({});

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Pop-up Import / Ekspor untuk Aspek Target, Catatan Wali Kelas, & Kenaikan/Kelulusan
  const recordIoInputRef = useRef<HTMLInputElement>(null);
  const [showRecordIoModal, setShowRecordIoModal] = useState(false);
  const [exportTargetAspectKey, setExportTargetAspectKey] = useState<string>('ALL');
  const [targetImportPreview, setTargetImportPreview] = useState<TargetImportPreviewRow[] | null>(null);
  const [textImportPreview, setTextImportPreview] = useState<SimpleTextImportPreviewRow[] | null>(null);

  // Sinkronkan tab ketika berpindah rute menu akademik
  useEffect(() => {
    if (mode) {
      setActiveTab(mode);
    }
  }, [mode]);

  // Reset pratinjau impor & pesan hanya ketika benar-benar berpindah kelas
  useEffect(() => {
    setGradeImportPreview(null);
    setError(null);
    setSuccessMsg(null);
    setExportSubjectIds(classSubjects.map((s) => s.id));
  }, [classId]);

  // Sinkronkan pilihan mapel ketika daftar mapel kelas diperbarui
  useEffect(() => {
    if (classSubjects.length > 0) {
      if (!classSubjects.some((s) => s.id === selectedSubjectId)) {
        setSelectedSubjectId(classSubjects[0].id);
      }
      setExportSubjectIds((prev) => {
        const validPrev = prev.filter((id) => classSubjects.some((s) => s.id === id));
        return validPrev.length > 0 ? validPrev : classSubjects.map((s) => s.id);
      });
    } else {
      setSelectedSubjectId('');
      setExportSubjectIds([]);
    }
  }, [classSubjects, selectedSubjectId]);

  // Sinkronkan draft nilai mapel terpilih
  useEffect(() => {
    if (!activePeriod || !selectedSubjectId) return;
    const next: Record<string, Record<string, number | null>> = {};
    const nextHidden: Record<string, Record<string, boolean>> = {};
    for (const st of activeStudents) {
      const existing = subjectGrades.find(
        (g) =>
          g.period_id === activePeriod.id &&
          g.student_id === st.id &&
          g.subject_id === selectedSubjectId
      );
      const compMap: Record<string, number | null> = {};
      const hideMap: Record<string, boolean> = {};
      for (const comp of activeComponents) {
        const val =
          existing?.component_scores[comp.code] ??
          (comp.code === 'KATABAH' ? existing?.component_scores['KITABAH'] : undefined);
        compMap[comp.code] = typeof val === 'number' ? val : null;
        hideMap[comp.code] = Boolean(existing?.hidden_components?.[comp.code]);
      }
      next[st.id] = compMap;
      nextHidden[st.id] = hideMap;
    }
    setScoreDrafts(next);
    setHiddenDrafts(nextHidden);
    setDirtyTabs((prev) => ({ ...prev, grades: false }));
  }, [activePeriod?.id, selectedSubjectId, activeStudents, subjectGrades, activeComponents]);

  // Sinkronkan draft Aspek Target, Catatan Wali Kelas, & Keputusan
  useEffect(() => {
    if (!activePeriod) return;
    const nextTargets: Record<string, TargetDraft> = {};
    const nextNotes: Record<string, string> = {};
    const nextNoteStyles: Record<string, { color: string; bold: boolean; italic: boolean }> = {};
    const nextDecisions: Record<string, string> = {};

    for (const st of activeStudents) {
      const rec = reportRecords.find(
        (r) => r.period_id === activePeriod.id && r.student_id === st.id
      );
      nextTargets[st.id] = {
        target_kitab_status: rec?.target_kitab_status ?? 'LENGKAP',
        target_kitab_note: rec?.target_kitab_note ?? '',
        target_hafalan_score: rec?.target_hafalan_score ?? '',
        target_hafalan_progress: rec?.target_hafalan_progress ?? '',
        target_hafalan_note: rec?.target_hafalan_note ?? '',
        target_security_has_violation: rec?.target_security_has_violation ?? false,
        target_security_resolved: rec?.target_security_resolved ?? true,
        target_security_note: rec?.target_security_note ?? '',
        target_attendance_sakit: rec?.target_attendance_sakit ?? 0,
        target_attendance_izin: rec?.target_attendance_izin ?? 0,
        target_attendance_alpa: rec?.target_attendance_alpa ?? 0,
        target_discipline_note: rec?.target_discipline_note ?? '',
        target_tashih_score:
          rec?.target_tashih_score ?? rec?.custom_target_values?.['tashihul_qur_an'] ?? '',
        target_tashih_note: rec?.target_tashih_note ?? '',
        custom_target_values: { ...(rec?.custom_target_values ?? {}) },
      };
      nextNotes[st.id] = rec?.homeroom_note ?? '';
      nextNoteStyles[st.id] = {
        color: rec?.homeroom_note_color || '#1e293b',
        bold: Boolean(rec?.homeroom_note_bold),
        italic: Boolean(rec?.homeroom_note_italic),
      };
      nextDecisions[st.id] = rec?.promotion_decision ?? '';
    }

    setTargetDrafts(nextTargets);
    setNoteDrafts(nextNotes);
    setNoteStyleDrafts(nextNoteStyles);
    setDecisionDrafts(nextDecisions);
    setDirtyTabs((prev) => ({ ...prev, targets: false, homeroom: false }));
  }, [activePeriod?.id, activeStudents, reportRecords]);

  useEffect(() => {
    const isCurrentDirty =
      activeTab === 'grades'
        ? dirtyTabs.grades
        : activeTab === 'targets'
          ? dirtyTabs.targets
          : activeTab === 'homeroom'
            ? dirtyTabs.homeroom
            : false;

    if (!isCurrentDirty) {
      setGuard(null);
      return;
    }

    const label =
      activeTab === 'grades'
        ? 'Simpan Nilai Mapel Ini'
        : activeTab === 'targets'
          ? 'Simpan Aspek Target'
          : 'Simpan Catatan';
    const message =
      activeTab === 'grades'
        ? 'Anda telah mengubah nilai pada mata pelajaran ini namun belum menyimpannya. Pastikan simpan terlebih dahulu.'
        : activeTab === 'targets'
          ? 'Anda telah mengubah isian Aspek Target namun belum menyimpannya. Pastikan simpan terlebih dahulu.'
          : 'Anda telah mengubah Catatan santri namun belum menyimpannya. Pastikan simpan terlebih dahulu.';

    setGuard({
      isDirty: true,
      message,
      saveLabel: label,
      onSave: () => {
        if (activeTab === 'grades') return saveHandlersRef.current.grades();
        if (activeTab === 'targets') return saveHandlersRef.current.targets();
        return saveHandlersRef.current.homeroom();
      },
      onDiscard: () => {
        setDirtyTabs((prev) => ({
          ...prev,
          [activeTab]: false,
        }));
      },
    });
  }, [activeTab, dirtyTabs, setGuard]);

  useEffect(() => () => setGuard(null), [setGuard]);

  if (!currentClass) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-center max-w-lg mx-auto">
        <p className="font-bold text-slate-900">Kelas tidak ditemukan</p>
        <Link to="/admin" className="text-sm text-whi-primary hover:underline mt-2 inline-block">
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  const examCardTakenByStudentId = useMemo(() => {
    const map = new Map<string, boolean>();
    if (!activePeriod) return map;
    for (const r of reportRecords) {
      if (r.period_id === activePeriod.id) {
        map.set(r.student_id, r.exam_card_taken === true);
      }
    }
    return map;
  }, [activePeriod, reportRecords]);

  const showUncollectedCardLabel = Boolean(effectiveExamSettings.show_uncollected_card_label);
  const enableScoreVisibilityControl = Boolean(effectiveExamSettings.enable_score_visibility_control);
  const hiddenScoreColor = effectiveExamSettings.hidden_score_color ?? 'GRAY';
  const uncollectedHiddenComponents = effectiveExamSettings.uncollected_card_hidden_components ?? [];
  const hiddenScoreCalculation = effectiveExamSettings.hidden_score_calculation ?? 'INCLUDE';

  const getEffectiveHiddenMap = (studentId: string): Record<string, boolean> => {
    const base: Record<string, boolean> = { ...(hiddenDrafts[studentId] ?? {}) };
    if (!examCardTakenByStudentId.get(studentId) && uncollectedHiddenComponents.length > 0) {
      const hideAll = uncollectedHiddenComponents.includes('ALL');
      for (const comp of activeComponents) {
        if (hideAll || uncollectedHiddenComponents.includes(comp.code)) {
          base[comp.code] = true;
        }
      }
    }
    return base;
  };

  const handleShowAllVisibility = () => {
    markTabDirty('grades');
    setHiddenDrafts((prev) => {
      const next = { ...prev };
      for (const st of activeStudents) {
        const compMap: Record<string, boolean> = { ...(next[st.id] ?? {}) };
        for (const comp of activeComponents) {
          compMap[comp.code] = false;
        }
        next[st.id] = compMap;
      }
      return next;
    });
  };

  const handleOpenVisibilityModal = () => {
    const defaultCodes = activeComponents.map((c) => c.code);
    setVisSelectedCompCodes(defaultCodes);
    const firstCode = defaultCodes[0];
    const currentlyShown = activeStudents
      .filter((st) => !residuIds.has(st.id) && !(firstCode && hiddenDrafts[st.id]?.[firstCode]))
      .map((st) => st.id);
    setVisSelectedStudentIds(currentlyShown);
    setVisStudentSearch('');
    setShowVisibilityModal(true);
  };

  const handleApplyPartialVisibility = () => {
    if (visSelectedCompCodes.length === 0) return;
    markTabDirty('grades');
    const shownSet = new Set(visSelectedStudentIds);
    setHiddenDrafts((prev) => {
      const next = { ...prev };
      for (const st of activeStudents) {
        const compMap: Record<string, boolean> = { ...(next[st.id] ?? {}) };
        for (const code of visSelectedCompCodes) {
          compMap[code] = !shownSet.has(st.id);
        }
        next[st.id] = compMap;
      }
      return next;
    });
    setShowVisibilityModal(false);
  };

  const periodClassGrades = subjectGrades.filter(
    (g) => g.period_id === activePeriod?.id && g.class_id === currentClass.id
  );

  const handleScoreChange = (studentId: string, compCode: string, raw: string) => {
    setError(null);
    if (raw.trim() === '') {
      markTabDirty('grades');
      setScoreDrafts((prev) => ({
        ...prev,
        [studentId]: { ...(prev[studentId] ?? {}), [compCode]: null },
      }));
      return;
    }
    const num = Number(raw);
    if (Number.isNaN(num)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(num * 100) / 100));
    markTabDirty('grades');
    setScoreDrafts((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] ?? {}), [compCode]: clamped },
    }));
  };

  useEffect(() => {
    if (activeComponents.length > 0 && !activeComponents.some((c) => c.code === bulkExamCode)) {
      setBulkExamCode(activeComponents[0].code);
    }
  }, [activeComponents, bulkExamCode]);

  const handleApplyAllForExam = () => {
    if (!bulkExamCode) return;
    setError(null);
    if (bulkExamScore.trim() === '') {
      markTabDirty('grades');
      setScoreDrafts((prev) => {
        const next = { ...prev };
        for (const st of activeStudents) {
          next[st.id] = { ...(next[st.id] ?? {}), [bulkExamCode]: null };
        }
        return next;
      });
      return;
    }
    const num = Number(bulkExamScore);
    if (Number.isNaN(num)) {
      setError('Masukkan angka nilai yang valid (0 - 100).');
      return;
    }
    const clamped = Math.max(0, Math.min(100, Math.round(num * 100) / 100));
    markTabDirty('grades');
    setScoreDrafts((prev) => {
      const next = { ...prev };
      for (const st of activeStudents) {
        next[st.id] = { ...(next[st.id] ?? {}), [bulkExamCode]: clamped };
      }
      return next;
    });
    const compLabel =
      activeComponents.find((c) => c.code === bulkExamCode)?.label ?? bulkExamCode;
    setSuccessMsg(
      `Nilai ${compLabel} seluruh santri (${activeStudents.length} anak) diisi ${clamped}. Klik "Simpan Nilai Mapel" untuk menyimpan permanen.`
    );
  };

  const currentLock = useMemo(
    () =>
      gradeLocks.find(
        (l) =>
          l.period_id === activePeriod?.id &&
          l.class_id === currentClass?.id &&
          l.subject_id === selectedSubjectId
      ) ?? null,
    [gradeLocks, activePeriod?.id, currentClass?.id, selectedSubjectId]
  );
  const isGradeLocked = Boolean(currentLock?.is_locked);
  const canUnlockGrade = isUnitApproverRole(role);

  const handleToggleGradeLock = async () => {
    if (!activePeriod || !currentClass || !selectedSubjectId) return;
    if (isGradeLocked && !canUnlockGrade) {
      setError('Hanya Admin Unit atau Super Admin yang dapat membuka kunci nilai.');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const nextLocked = !isGradeLocked;
      if (currentLock) {
        await dataRepository.update('grade_locks', currentLock.id, {
          is_locked: nextLocked,
          locked_by_user_id: user?.id ?? null,
          locked_by_name: user?.full_name ?? null,
          locked_at: nextLocked ? new Date().toISOString() : null,
        });
      } else {
        await dataRepository.create('grade_locks', {
          period_id: activePeriod.id,
          class_id: currentClass.id,
          subject_id: selectedSubjectId,
          is_locked: nextLocked,
          locked_by_user_id: user?.id ?? null,
          locked_by_name: user?.full_name ?? null,
          locked_at: new Date().toISOString(),
        });
      }
      const subName = selectedSubject ? formatSubjectDisplayName(selectedSubject) : selectedSubjectId;
      await dataRepository.logActivity(
        nextLocked ? 'LOCK_GRADE' : 'UNLOCK_GRADE',
        `${nextLocked ? 'Mengunci' : 'Membuka kunci'} nilai mapel ${subName} kelas ${currentClass.name}.`
      );
      setSuccessMsg(
        nextLocked
          ? `Nilai mapel "${subName}" telah dikunci. Perubahan oleh Admin Kelas memerlukan persetujuan Admin Unit / Super Admin.`
          : `Kunci nilai mapel "${subName}" telah dibuka.`
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status kunci nilai.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSubjectGrades = async (): Promise<boolean> => {
    if (cutOffLocked) {
      setError('Input nilai sedang dikunci (CutOff aktif). Hubungi Superadmin untuk membuka kunci.');
      return false;
    }
    if (!activePeriod || !selectedSubjectId) return false;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const eligibleStudents = activeStudents.filter((st) => !residuIds.has(st.id));
      const items: Array<Partial<SubjectGrade>> = eligibleStudents.map((st) => {
        const scores = scoreDrafts[st.id] ?? {};
        const finalScore = calculateFinalScore(
          scores,
          effectiveExamSettings.components,
          effectiveExamSettings.calculation_mode,
          {
            hiddenComponents: getEffectiveHiddenMap(st.id),
            hiddenCalculation: hiddenScoreCalculation,
          }
        );
        const { predicate, description } = resolvePredicate(
          finalScore,
          effectiveExamSettings.predicate_rules
        );

        return {
          period_id: activePeriod.id,
          class_id: currentClass.id,
          student_id: st.id,
          subject_id: selectedSubjectId,
          component_scores: scores,
          hidden_components: hiddenDrafts[st.id] ?? {},
          final_score: finalScore,
          predicate,
          description,
          updated_by: user?.id ?? null,
        };
      });

      const subObj = classSubjects.find((s) => s.id === selectedSubjectId);
      const subName = subObj ? formatSubjectDisplayName(subObj) : selectedSubjectId;

      if (isGradeLocked && role === 'ADMIN_CLASS') {
        await dataRepository.create('approval_requests', {
          request_type: 'UNLOCK_GRADE_EDIT',
          status: 'PENDING',
          requested_by_user_id: user?.id ?? '',
          requested_by_name: user?.full_name ?? 'Admin Kelas',
          class_id: currentClass.id,
          student_id: null,
          subject_id: selectedSubjectId,
          period_id: activePeriod.id,
          title: `Pengajuan Ubah Nilai Terkunci: ${subName}`,
          description: `Admin Kelas mengajukan perubahan nilai mapel ${subName} kelas ${currentClass.name} (${eligibleStudents.length} santri).`,
          payload_json: JSON.stringify({ items }),
          reviewed_by_user_id: null,
          reviewed_by_name: null,
          reviewed_at: null,
          review_note: null,
        });
        await dataRepository.logActivity(
          'REQUEST_GRADE_EDIT',
          `Mengajukan perubahan nilai terkunci mapel ${subName} kelas ${currentClass.name}.`
        );
        setSuccessMsg(
          `Nilai mapel "${subName}" sedang dikunci. Pengajuan perubahan nilai telah dikirim ke Admin Unit / Super Admin.`
        );
        setDirtyTabs((prev) => ({ ...prev, grades: false }));
        await refreshEntities(['approval_requests']);
        return true;
      }

      const res = await dataRepository.batchUpsert(
        'subject_grades',
        items,
        (ex, inc) =>
          ex.period_id === inc.period_id &&
          ex.student_id === inc.student_id &&
          ex.subject_id === inc.subject_id
      );

      await dataRepository.logActivity(
        'UPDATE_GRADE',
        `Menyimpan nilai mapel ${subName} kelas ${currentClass.name} (${res.inserted} baru, ${res.updated} diperbarui).`
      );
      setSuccessMsg(`Nilai mapel "${subName}" berhasil disimpan untuk ${eligibleStudents.length} santri valid.`);
      setDirtyTabs((prev) => ({ ...prev, grades: false }));
      await refreshEntities(['subject_grades']);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan nilai mapel.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const toggleExportSubject = (subId: string) => {
    setExportSubjectIds((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]
    );
  };

  const handleExportGrades = (format: 'xlsx' | 'csv') => {
    const selected = classSubjects.filter((s) => exportSubjectIds.includes(s.id));
    if (selected.length === 0) {
      setError('Pilih minimal 1 mata pelajaran untuk diekspor.');
      return;
    }
    exportClassGradesToSpreadsheet(
      activeStudents,
      selected,
      activeComponents,
      periodClassGrades,
      currentClass.name,
      format
    );
  };

  const handleImportGradeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const result = await parseClassGradesImportFile(
        file,
        activeStudents,
        classSubjects,
        periodClassGrades,
        effectiveExamSettings
      );
      if (result.matchedColumnsCount === 0) {
        setError(
          'Tidak ada kolom mata pelajaran yang cocok pada file ini. Gunakan file template hasil Ekspor Nilai agar header kolom otomatis sesuai.'
        );
      }
      setGradeImportPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file spreadsheet nilai.');
    }
    e.target.value = '';
  };

  const handleCommitGradeImport = async () => {
    if (cutOffLocked) {
      setError('Input nilai sedang dikunci (CutOff aktif). Hubungi Superadmin untuk membuka kunci.');
      return;
    }
    if (!gradeImportPreview || !activePeriod) return;
    const validRows = gradeImportPreview.rows.filter((r) => r.validToImport && r.studentId);
    if (validRows.length === 0) return;

    setSaving(true);
    setError(null);
    try {
      const items: Array<Partial<SubjectGrade>> = [];
      for (const r of validRows) {
        for (const p of r.gradePayloads) {
          const existing = subjectGrades.find(
            (g) =>
              g.period_id === activePeriod.id &&
              g.student_id === r.studentId &&
              g.subject_id === p.subject_id
          );
          const existingHidden = existing?.hidden_components ?? {};
          const recomputedFinal =
            hiddenScoreCalculation === 'INCLUDE'
              ? p.final_score
              : calculateFinalScore(
                p.component_scores,
                effectiveExamSettings.components,
                effectiveExamSettings.calculation_mode,
                {
                  hiddenComponents: {
                    ...existingHidden,
                    ...(!examCardTakenByStudentId.get(r.studentId!) &&
                      uncollectedHiddenComponents.length > 0
                      ? Object.fromEntries(
                        activeComponents
                          .filter(
                            (c) =>
                              uncollectedHiddenComponents.includes('ALL') ||
                              uncollectedHiddenComponents.includes(c.code)
                          )
                          .map((c) => [c.code, true])
                      )
                      : {}),
                  },
                  hiddenCalculation: hiddenScoreCalculation,
                }
              );
          const recomputedPred =
            hiddenScoreCalculation === 'INCLUDE'
              ? { predicate: p.predicate, description: p.description }
              : resolvePredicate(recomputedFinal, effectiveExamSettings.predicate_rules);
          items.push({
            period_id: activePeriod.id,
            class_id: currentClass.id,
            student_id: r.studentId!,
            subject_id: p.subject_id,
            component_scores: p.component_scores,
            hidden_components: existingHidden,
            final_score: recomputedFinal,
            predicate: recomputedPred.predicate,
            description: recomputedPred.description,
            updated_by: user?.id ?? null,
          });
        }
      }

      const res = await dataRepository.batchUpsert(
        'subject_grades',
        items,
        (ex, inc) =>
          ex.period_id === inc.period_id &&
          ex.student_id === inc.student_id &&
          ex.subject_id === inc.subject_id
      );

      await dataRepository.logActivity(
        'IMPORT_GRADE',
        `Impor nilai kelas ${currentClass.name}: ${res.inserted} entri baru, ${res.updated} diperbarui.`
      );
      setSuccessMsg(
        `Impor nilai berhasil: ${res.inserted} entri mapel baru, ${res.updated} entri diperbarui.`
      );
      setGradeImportPreview(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil impor nilai.');
    } finally {
      setSaving(false);
    }
  };

  const upsertReportRecords = async (
    builder: (studentId: string, existing?: StudentReportRecord) => Partial<StudentReportRecord>,
    actionType: string,
    description: string,
    successText: string
  ): Promise<boolean> => {
    if (cutOffLocked) {
      setError('Perubahan data nilai rapor sedang dikunci (CutOff aktif).');
      return false;
    }
    if (!activePeriod) return false;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const items: Array<Partial<StudentReportRecord>> = activeStudents.map((st) => {
        const existing = reportRecords.find(
          (r) => r.period_id === activePeriod.id && r.student_id === st.id
        );
        return {
          period_id: activePeriod.id,
          class_id: currentClass.id,
          student_id: st.id,
          target_kitab_status: existing?.target_kitab_status ?? null,
          target_kitab_note: existing?.target_kitab_note ?? null,
          target_hafalan_score: existing?.target_hafalan_score ?? null,
          target_hafalan_progress: existing?.target_hafalan_progress ?? null,
          target_hafalan_note: existing?.target_hafalan_note ?? null,
          target_security_has_violation: existing?.target_security_has_violation ?? false,
          target_security_resolved: existing?.target_security_resolved ?? true,
          target_security_note: existing?.target_security_note ?? null,
          target_attendance_sakit: existing?.target_attendance_sakit ?? 0,
          target_attendance_izin: existing?.target_attendance_izin ?? 0,
          target_attendance_alpa: existing?.target_attendance_alpa ?? 0,
          target_discipline_note: existing?.target_discipline_note ?? null,
          target_tashih_score: existing?.target_tashih_score ?? null,
          target_tashih_note: existing?.target_tashih_note ?? null,
          custom_target_values: existing?.custom_target_values ?? {},
          homeroom_note: existing?.homeroom_note ?? null,
          homeroom_note_color: existing?.homeroom_note_color ?? null,
          homeroom_note_bold: existing?.homeroom_note_bold ?? false,
          homeroom_note_italic: existing?.homeroom_note_italic ?? false,
          promotion_decision: existing?.promotion_decision ?? null,
          is_validated: existing?.is_validated ?? false,
          exam_card_taken: existing?.exam_card_taken ?? false,
          exam_card_number: existing?.exam_card_number ?? null,
          release_status_code: existing?.release_status_code ?? 'TERBIT',
          wa_sent_at: existing?.wa_sent_at ?? null,
          ...builder(st.id, existing),
        };
      });

      await dataRepository.batchUpsert(
        'student_report_records',
        items,
        (ex, inc) => ex.period_id === inc.period_id && ex.student_id === inc.student_id
      );

      await dataRepository.logActivity(actionType, description);
      setSuccessMsg(successText);
      setDirtyTabs((prev) => ({
        ...prev,
        ...(actionType === 'UPDATE_TARGET_ASPECTS' || actionType === 'IMPORT_TARGET_ASPECTS'
          ? { targets: false }
          : {}),
        ...(actionType === 'UPDATE_HOMEROOM_NOTE' ? { homeroom: false } : {}),
      }));
      await refreshEntities(['student_report_records']);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data rapor.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTargets = () =>
    upsertReportRecords(
      (studentId) => {
        const d = targetDrafts[studentId] ?? DEFAULT_TARGET_DRAFT;
        return {
          target_kitab_status: d.target_kitab_status.trim() || null,
          target_kitab_note: d.target_kitab_note.trim() || null,
          target_hafalan_score: d.target_hafalan_score.trim() || null,
          target_hafalan_progress: d.target_hafalan_progress.trim() || null,
          target_hafalan_note: d.target_hafalan_note.trim() || null,
          target_security_has_violation: d.target_security_has_violation,
          target_security_resolved: d.target_security_has_violation
            ? d.target_security_resolved
            : true,
          target_security_note: d.target_security_note.trim() || null,
          target_attendance_sakit: Math.max(0, Number(d.target_attendance_sakit) || 0),
          target_attendance_izin: Math.max(0, Number(d.target_attendance_izin) || 0),
          target_attendance_alpa: Math.max(0, Number(d.target_attendance_alpa) || 0),
          target_discipline_note: d.target_discipline_note.trim() || null,
          target_tashih_score: d.target_tashih_score.trim() || null,
          target_tashih_note: d.target_tashih_note.trim() || null,
          custom_target_values: d.custom_target_values ?? {},
        };
      },
      'UPDATE_TARGET_ASPECTS',
      `Menyimpan Aspek Nilai Target kelas ${currentClass.name}.`,
      `Aspek Nilai Target untuk ${activeStudents.length} santri berhasil disimpan.`
    );

  const handleSaveHomeroomNotes = () =>
    upsertReportRecords(
      (studentId) => {
        const stStyle = noteStyleDrafts[studentId] ?? {
          color: '#1e293b',
          bold: false,
          italic: false,
        };
        return {
          homeroom_note: noteDrafts[studentId]?.trim() || null,
          homeroom_note_color: stStyle.color || '#1e293b',
          homeroom_note_bold: Boolean(stStyle.bold),
          homeroom_note_italic: Boolean(stStyle.italic),
        };
      },
      'UPDATE_HOMEROOM_NOTE',
      `Menyimpan Catatan ${currentClass.name}.`,
      `Catatan untuk ${activeStudents.length} santri berhasil disimpan.`
    );

  saveHandlersRef.current = {
    grades: handleSaveSubjectGrades,
    targets: handleSaveTargets,
    homeroom: handleSaveHomeroomNotes,
  };

  const handleSaveDecisions = () =>
    upsertReportRecords(
      (studentId) => ({
        promotion_decision: decisionDrafts[studentId]?.trim().toUpperCase() || null,
      }),
      'UPDATE_PROMOTION_DECISION',
      `Menyimpan Keputusan Kenaikan/Kelulusan kelas ${currentClass.name}.`,
      `Keputusan Kenaikan/Kelulusan untuk ${activeStudents.length} santri berhasil disimpan.`
    );

  const suggestedPromotionText = (() => {
    if (currentClass.is_final_grade) return 'LULUS';
    const nextGrade = currentClass.grade_number + 1;
    const suffix = currentClass.level_group === 'TSANAWIYAH' ? 'TSANAWIYAH' : 'ALIYAH';
    return `NAIK KE KELAS ${nextGrade} ${suffix}`;
  })();

  const applyAllDecisions = (val: string) => {
    const next: Record<string, string> = {};
    for (const st of activeStudents) {
      next[st.id] = val;
    }
    setDecisionDrafts(next);
  };

  const handleRecordIoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const customAspects = targetAspectOrder
        .filter((a) => !['tashihul_qur_an', 'kitab', 'hafalan', 'keamanan', 'kehadiran'].includes(a.key))
        .map((a) => ({ key: a.key, label: a.label }));
      if (activeTab === 'targets') {
        const rows = await parseTargetAspectsImportFile(file, activeStudents, customAspects);
        setTargetImportPreview(rows);
        setTextImportPreview(null);
      } else if (activeTab === 'homeroom') {
        const rows = await parseSimpleStudentTextImportFile(file, activeStudents, false);
        setTextImportPreview(rows);
        setTargetImportPreview(null);
      } else if (activeTab === 'decision') {
        const rows = await parseSimpleStudentTextImportFile(file, activeStudents, true);
        setTextImportPreview(rows);
        setTargetImportPreview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file spreadsheet.');
    }
    e.target.value = '';
  };

  const handleCommitRecordImport = async () => {
    if (activeTab === 'targets' && targetImportPreview) {
      const valid = targetImportPreview.filter((r) => r.validToImport && r.payload);
      if (valid.length === 0) return;
      const byId = new Map(valid.map((r) => [r.studentId, r.payload!]));
      const merged = { ...targetDrafts };
      for (const [sid, p] of byId.entries()) {
        const existing = merged[sid] ?? DEFAULT_TARGET_DRAFT;
        merged[sid] = {
          ...existing,
          ...p,
          custom_target_values: {
            ...(existing.custom_target_values ?? {}),
            ...(p.custom_target_values ?? {}),
          },
        };
      }
      setTargetDrafts(merged);
      await upsertReportRecords(
        (sid) => {
          const d = merged[sid] ?? DEFAULT_TARGET_DRAFT;
          return {
            target_kitab_status: d.target_kitab_status.trim() || null,
            target_kitab_note: d.target_kitab_note.trim() || null,
            target_hafalan_score: d.target_hafalan_score.trim() || null,
            target_hafalan_progress: d.target_hafalan_progress.trim() || null,
            target_hafalan_note: d.target_hafalan_note.trim() || null,
            target_security_has_violation: d.target_security_has_violation,
            target_security_resolved: d.target_security_has_violation ? d.target_security_resolved : true,
            target_security_note: d.target_security_note.trim() || null,
            target_attendance_sakit: Math.max(0, Number(d.target_attendance_sakit) || 0),
            target_attendance_izin: Math.max(0, Number(d.target_attendance_izin) || 0),
            target_attendance_alpa: Math.max(0, Number(d.target_attendance_alpa) || 0),
            target_discipline_note: d.target_discipline_note.trim() || null,
            target_tashih_score: d.target_tashih_score.trim() || null,
            target_tashih_note: d.target_tashih_note.trim() || null,
            custom_target_values: d.custom_target_values ?? {},
          };
        },
        'IMPORT_TARGET_ASPECTS',
        `Impor Aspek Target kelas ${currentClass.name} (${valid.length} santri).`,
        `Impor Aspek Target untuk ${valid.length} santri berhasil disimpan.`
      );
      setTargetImportPreview(null);
      setShowRecordIoModal(false);
    } else if (activeTab === 'homeroom' && textImportPreview) {
      const valid = textImportPreview.filter((r) => r.validToImport);
      if (valid.length === 0) return;
      const merged = { ...noteDrafts };
      for (const r of valid) {
        merged[r.studentId] = r.value;
      }
      setNoteDrafts(merged);
      await upsertReportRecords(
        (sid) => ({ homeroom_note: merged[sid]?.trim() || null }),
        'IMPORT_HOMEROOM_NOTES',
        `Impor Catatan ${currentClass.name} (${valid.length} santri).`,
        `Impor Catatan untuk ${valid.length} santri berhasil disimpan.`
      );
      setTextImportPreview(null);
      setShowRecordIoModal(false);
    } else if (activeTab === 'decision' && textImportPreview) {
      const valid = textImportPreview.filter((r) => r.validToImport);
      if (valid.length === 0) return;
      const merged = { ...decisionDrafts };
      for (const r of valid) {
        merged[r.studentId] = r.value;
      }
      setDecisionDrafts(merged);
      await upsertReportRecords(
        (sid) => ({ promotion_decision: merged[sid]?.trim().toUpperCase() || null }),
        'IMPORT_PROMOTION_DECISIONS',
        `Impor Keputusan Kenaikan/Kelulusan ${currentClass.name} (${valid.length} santri).`,
        `Impor Keputusan Kenaikan/Kelulusan untuk ${valid.length} santri berhasil disimpan.`
      );
      setTextImportPreview(null);
      setShowRecordIoModal(false);
    }
  };

  const pageHeading =
    activeTab === 'targets'
      ? 'Input Aspek Target'
      : activeTab === 'homeroom'
        ? 'Input Catatan'
        : activeTab === 'decision'
          ? 'Input Kenaikan & Kelulusan'
          : 'Input Nilai Ujian';

  return (
    <div className="space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#0f2617] flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-[#1b7e3c]" />
            <span>
              {pageHeading} — {currentClass.name}
            </span>
          </h1>
          <p className="text-sm text-[#4d6a55]">
            TP {activePeriod?.academic_year} • Semester {activePeriod?.semester} •{' '}
            <strong>{activeStudents.length}</strong> Santri Aktif •{' '}
            <strong>{classSubjects.length}</strong> Mapel/Kitab
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {activeTab === 'grades' ? (
            classSubjects.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setShowExportPanel(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#1b7e3c]/40 bg-white hover:bg-[#e8f4e8] text-[#0f4624] text-xs sm:text-sm font-semibold shadow-2xs transition-all duration-200 hover:-translate-y-0.5"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#1b7e3c]" />
                  <span>Import / Ekspor Nilai</span>
                </button>
                <button
                  type="button"
                  disabled={saving || cutOffLocked}
                  onClick={() => {
                    const subLabel = selectedSubject ? formatSubjectDisplayName(selectedSubject) : 'ini';
                    const isRequest = isGradeLocked && role === 'ADMIN_CLASS';
                    setConfirmDialog({
                      title: isRequest ? 'Konfirmasi Ajukan Perubahan Nilai' : 'Konfirmasi Simpan Nilai',
                      message: isRequest
                        ? `Nilai mapel "${subLabel}" sedang dikunci. Kirim pengajuan perubahan nilai untuk kelas ${currentClass.name}?`
                        : `Simpan nilai mapel "${subLabel}" untuk ${activeStudents.length} santri kelas ${currentClass.name}?`,
                      confirmLabel: isRequest ? 'Ya, Ajukan Perubahan' : 'Ya, Simpan Nilai',
                      onConfirm: async () => {
                        await handleSaveSubjectGrades();
                      },
                    });
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Menyimpan...'
                      : cutOffLocked
                        ? 'Terkunci (CutOff)'
                        : isGradeLocked && role === 'ADMIN_CLASS'
                          ? 'Ajukan Perubahan Nilai'
                          : 'Simpan Nilai Mapel Ini'}
                  </span>
                </button>
              </>
            )
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setTargetImportPreview(null);
                  setTextImportPreview(null);
                  setExportTargetAspectKey(selectedTargetAspectKey);
                  setShowRecordIoModal(true);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#1b7e3c]/40 bg-white hover:bg-[#e8f4e8] text-[#0f4624] text-xs sm:text-sm font-semibold shadow-2xs transition-all duration-200 hover:-translate-y-0.5"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#1b7e3c]" />
                <span>Import / Ekspor</span>
              </button>
              <button
                type="button"
                disabled={saving || cutOffLocked || (activeTab === 'decision' && !isSemester2)}
                onClick={() => {
                  const tabLabel =
                    activeTab === 'targets'
                      ? 'Aspek Target'
                      : activeTab === 'homeroom'
                        ? 'Catatan'
                        : 'Keputusan Kenaikan / Kelulusan';
                  setConfirmDialog({
                    title: `Konfirmasi Simpan ${tabLabel}`,
                    message: `Simpan perubahan ${tabLabel} untuk ${activeStudents.length} santri kelas ${currentClass.name}?`,
                    confirmLabel: 'Ya, Simpan',
                    onConfirm: async () => {
                      if (activeTab === 'targets') {
                        await handleSaveTargets();
                        return;
                      }
                      if (activeTab === 'homeroom') {
                        await handleSaveHomeroomNotes();
                        return;
                      }
                      await handleSaveDecisions();
                    },
                  });
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-whi-primary hover:bg-whi-dark text-white text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>
                  {saving
                    ? 'Menyimpan...'
                    : cutOffLocked
                      ? 'Terkunci (CutOff)'
                      : activeTab === 'targets'
                        ? 'Simpan Aspek Target'
                        : activeTab === 'homeroom'
                          ? 'Simpan Catatan Wali'
                          : 'Simpan Keputusan Smt 2'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {cutOffLocked ? (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">CutOff Aktif — Input &amp; Perubahan Nilai Dikunci</p>
            <p className="text-xs text-rose-800 mt-0.5">
              Seluruh perubahan nilai rapor saat ini dikunci oleh Superadmin melalui Pengaturan Aplikasi. Data identitas santri di Data Master tetap dapat diperbarui.
            </p>
          </div>
        </div>
      ) : cutOffRemainingMs !== null ? (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="font-semibold">
              Batas Waktu Input Nilai (CutOff): segera lengkapi &amp; simpan nilai sebelum terkunci otomatis.
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 font-mono text-xs font-extrabold text-amber-950">
            {formatCutOffCountdown(cutOffRemainingMs)}
          </span>
        </div>
      ) : null}

      {/* Pilih Mapel (Kiri bawah judul) + Nama Kitab & Pengampu setelahnya */}
      {activeTab === 'grades' && classSubjects.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 bg-white rounded-2xl border border-emerald-100 p-3.5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <label className="text-xs font-semibold text-slate-600 shrink-0">Pilih Mapel:</label>
            <select
              value={selectedSubjectId}
              onChange={async (e) => {
                const nextId = e.target.value;
                if (nextId === selectedSubjectId) return;
                const ok = await confirmIfDirty();
                if (!ok) return;
                setSelectedSubjectId(nextId);
                setError(null);
                setSuccessMsg(null);
              }}
              className="w-full sm:w-auto rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-[#0f4624] focus:outline-none focus:ring-2 focus:ring-emerald-200"
            >
              {classSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.subject_name}
                </option>
              ))}
            </select>
          </div>
          {selectedSubject && (
            <div className="text-xs bg-[#e8f4e8] text-[#0f4624] border border-[#d5e8d8] px-3 py-1.5 rounded-xl font-medium flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                Kitab: <strong>{selectedSubject.kitab_name || '-'}</strong>
              </span>
              <span className="text-emerald-400">•</span>
              <span>
                Pengampu: <strong>{selectedSubject.teacher_name || '-'}</strong>
              </span>
            </div>
          )}

          <div className="relative w-full sm:w-64 sm:ml-auto">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Cari nama atau NIS santri..."
              className="w-full rounded-xl border border-slate-200 pl-8 pr-8 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-whi-primary"
            />
            {studentSearch && (
              <button
                type="button"
                onClick={() => setStudentSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                title="Bersihkan pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pop-up Modal Import / Ekspor (Aspek Target, Catatan Wali Kelas, Kenaikan) */}
      <EcoModal
        open={showRecordIoModal && activeTab !== 'grades'}
        onClose={() => setShowRecordIoModal(false)}
        title={`Import & Ekspor — ${pageHeading}`}
        subtitle={`Kelas ${currentClass.name} (${activeStudents.length} santri aktif)`}
        icon={<FileSpreadsheet className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-2xl"
      >
        <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
            1. Ekspor Data &amp; Unduh Template
          </p>
          {activeTab === 'targets' && (
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#3f493f]">
                Pilih Aspek Target untuk Ekspor / Template:
              </label>
              <select
                value={exportTargetAspectKey}
                onChange={(e) => setExportTargetAspectKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#d5e8d8] bg-white text-xs font-semibold text-[#172318] focus:outline-none focus:ring-2 focus:ring-[#1b7e3c]/25"
              >
                <option value="ALL">Semua Aspek Target</option>
                {targetAspectOrder
                  .filter((a) => a.visible)
                  .map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(['xlsx', 'csv'] as const).map((fmt) => (
              <button
                key={`exp-${fmt}`}
                type="button"
                onClick={() => {
                  const slug = currentClass.name.replace(/\s+/g, '_').toLowerCase();
                  if (activeTab === 'targets') {
                    const chosen = targetAspectOrder.find((a) => a.key === exportTargetAspectKey);
                    const visibleAspects = targetAspectOrder
                      .filter((a) => a.visible)
                      .map((a) => ({ key: a.key, label: a.label }));
                    const customAspects = visibleAspects.filter(
                      (a) =>
                        !['tashihul_qur_an', 'kitab', 'hafalan', 'keamanan', 'kehadiran'].includes(
                          a.key
                        )
                    );
                    exportTargetAspectsToSpreadsheet(
                      activeStudents,
                      targetDrafts,
                      currentClass.name,
                      fmt,
                      false,
                      exportTargetAspectKey === 'ALL'
                        ? { key: 'ALL' }
                        : { key: exportTargetAspectKey, label: chosen?.label ?? exportTargetAspectKey },
                      customAspects,
                      visibleAspects
                    );
                  } else if (activeTab === 'homeroom') {
                    exportSimpleStudentTextSpreadsheet(activeStudents, noteDrafts, 'Catatan', `catatan_${slug}`, fmt, false);
                  } else {
                    exportSimpleStudentTextSpreadsheet(activeStudents, decisionDrafts, 'Keputusan Kenaikan/Kelulusan', `keputusan_akhir_${slug}`, fmt, false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold transition-colors"
              >
                <FileDown className="w-4 h-4 text-[#1b7e3c]" />
                <span>Ekspor Data (.{fmt.toUpperCase()})</span>
              </button>
            ))}
            {(['xlsx', 'csv'] as const).map((fmt) => (
              <button
                key={`tpl-${fmt}`}
                type="button"
                onClick={() => {
                  const slug = currentClass.name.replace(/\s+/g, '_').toLowerCase();
                  if (activeTab === 'targets') {
                    const chosen = targetAspectOrder.find((a) => a.key === exportTargetAspectKey);
                    const visibleAspects = targetAspectOrder
                      .filter((a) => a.visible)
                      .map((a) => ({ key: a.key, label: a.label }));
                    const customAspects = visibleAspects.filter(
                      (a) =>
                        !['tashihul_qur_an', 'kitab', 'hafalan', 'keamanan', 'kehadiran'].includes(
                          a.key
                        )
                    );
                    exportTargetAspectsToSpreadsheet(
                      activeStudents,
                      targetDrafts,
                      currentClass.name,
                      fmt,
                      true,
                      exportTargetAspectKey === 'ALL'
                        ? { key: 'ALL' }
                        : { key: exportTargetAspectKey, label: chosen?.label ?? exportTargetAspectKey },
                      customAspects,
                      visibleAspects
                    );
                  } else if (activeTab === 'homeroom') {
                    exportSimpleStudentTextSpreadsheet(activeStudents, noteDrafts, 'Catatan', `template_catatan_${slug}`, fmt, true);
                  } else {
                    exportSimpleStudentTextSpreadsheet(activeStudents, decisionDrafts, 'Keputusan Kenaikan/Kelulusan', `template_keputusan_${slug}`, fmt, true);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#3f493f] text-xs font-semibold transition-colors"
              >
                <Download className="w-4 h-4 text-[#1b7e3c]" />
                <span>Unduh Template (.{fmt.toUpperCase()})</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
              2. Impor Massal (.XLSX / .CSV)
            </p>
            <input
              ref={recordIoInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleRecordIoFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => recordIoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold shadow-xs"
            >
              <FileUp className="w-4 h-4" />
              <span>Pilih File Excel / CSV</span>
            </button>
          </div>

          {activeTab === 'targets' && targetImportPreview && (
            <div className="space-y-3">
              <div className="max-h-52 overflow-y-auto border border-[#d5e8d8] rounded-xl bg-white">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f0f5f0] border-b border-[#d5e8d8] text-[#3f493f] sticky top-0">
                    <tr>
                      <th className="py-2 px-3">NIS</th>
                      <th className="py-2 px-3">Nama Santri</th>
                      <th className="py-2 px-3">Ringkasan Data</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {targetImportPreview.map((r) => {
                      const p = r.payload;
                      const summaryParts: string[] = [];
                      if (p) {
                        if (p.target_tashih_score !== undefined || p.target_tashih_note !== undefined) {
                          summaryParts.push(`Tashih: ${p.target_tashih_score || '—'}`);
                        }
                        if (p.target_kitab_status !== undefined) {
                          summaryParts.push(`Kitab: ${p.target_kitab_status}`);
                        }
                        if (
                          p.target_hafalan_score !== undefined ||
                          p.target_hafalan_progress !== undefined
                        ) {
                          const hVal = [p.target_hafalan_score, p.target_hafalan_progress]
                            .filter(Boolean)
                            .join(' • ');
                          summaryParts.push(`Hafalan: ${hVal || '—'}`);
                        }
                        if (p.target_security_has_violation !== undefined) {
                          summaryParts.push(
                            `Keamanan: ${p.target_security_has_violation ? 'Ada' : 'Tertib'}`
                          );
                        }
                        if (
                          p.target_attendance_sakit !== undefined ||
                          p.target_attendance_izin !== undefined ||
                          p.target_attendance_alpa !== undefined
                        ) {
                          summaryParts.push(
                            `S/I/A: ${p.target_attendance_sakit ?? 0}/${p.target_attendance_izin ?? 0}/${p.target_attendance_alpa ?? 0}`
                          );
                        }
                        if (p.custom_target_values) {
                          for (const [k, v] of Object.entries(p.custom_target_values)) {
                            const lbl = targetAspectOrder.find((a) => a.key === k)?.label ?? k;
                            summaryParts.push(`${lbl}: ${v || '—'}`);
                          }
                        }
                      }
                      return (
                      <tr key={r.rowNumber} className={r.validToImport ? '' : 'bg-rose-50/60'}>
                        <td className="py-2 px-3 font-mono">{r.nis}</td>
                        <td className="py-2 px-3 font-semibold">{r.studentName}</td>
                        <td className="py-2 px-3 text-slate-700">
                          {summaryParts.length > 0 ? summaryParts.join(' | ') : '—'}
                        </td>
                        <td className="py-2 px-3">
                          {r.validToImport ? (
                            <span className="text-[#1b7e3c] font-semibold">Siap</span>
                          ) : (
                            <span className="text-[#ba1a1a]">{r.errors.join(' ')}</span>
                          )}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving || targetImportPreview.filter((r) => r.validToImport).length === 0}
                  onClick={handleCommitRecordImport}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {saving
                    ? 'Menyimpan...'
                    : `Simpan ${targetImportPreview.filter((r) => r.validToImport).length} Data Valid`}
                </button>
              </div>
            </div>
          )}

          {activeTab !== 'targets' && textImportPreview && (
            <div className="space-y-3">
              <div className="max-h-52 overflow-y-auto border border-[#d5e8d8] rounded-xl bg-white">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f0f5f0] border-b border-[#d5e8d8] text-[#3f493f] sticky top-0">
                    <tr>
                      <th className="py-2 px-3">NIS</th>
                      <th className="py-2 px-3">Nama Santri</th>
                      <th className="py-2 px-3">Isi</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {textImportPreview.map((r) => (
                      <tr key={r.rowNumber} className={r.validToImport ? '' : 'bg-rose-50/60'}>
                        <td className="py-2 px-3 font-mono">{r.nis}</td>
                        <td className="py-2 px-3 font-semibold">{r.studentName}</td>
                        <td className="py-2 px-3">{r.value || '—'}</td>
                        <td className="py-2 px-3">
                          {r.validToImport ? (
                            <span className="text-[#1b7e3c] font-semibold">Siap</span>
                          ) : (
                            <span className="text-[#ba1a1a]">{r.errors.join(' ')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving || textImportPreview.filter((r) => r.validToImport).length === 0}
                  onClick={handleCommitRecordImport}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {saving
                    ? 'Menyimpan...'
                    : `Simpan ${textImportPreview.filter((r) => r.validToImport).length} Data Valid`}
                </button>
              </div>
            </div>
          )}
        </div>
      </EcoModal>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#ffdad6]/70 border border-[#ba1a1a]/30 text-[#93000a] text-sm flex items-start gap-2 animate-scale-in">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-[#e4f7d3] border border-[#d5e8d8] text-[#0f4624] text-sm font-medium animate-scale-in">
          {successMsg}
        </div>
      )}

      {activeStudents.length === 0 ? (
        <div className="bg-white rounded-xl border border-emerald-100 p-8 text-center text-slate-500 text-sm">
          Belum ada santri berstatus <strong>AKTIF</strong> di kelas {currentClass.name}. Tambahkan atau impor santri melalui menu <strong>Master Data → Data Santri</strong>.
        </div>
      ) : (
        <>
          {/* TAB 1: NILAI MAPEL & UJIAN */}
          {activeTab === 'grades' && (
            <div className="space-y-4">
              {classSubjects.length === 0 ? (
                <div className="bg-white rounded-xl border border-emerald-100 p-8 text-center text-slate-500 text-sm">
                  Belum ada mata pelajaran/kitab yang dipetakan untuk kelas {currentClass.name}. Tambahkan melalui menu <strong>Master Data → Mapel & Kitab</strong>.
                </div>
              ) : (
                <>
                  {/* Pop-up Pilihan Import & Ekspor Nilai */}
                  <EcoModal
                    open={showExportPanel}
                    onClose={() => setShowExportPanel(false)}
                    title="Import & Ekspor Nilai Ujian"
                    subtitle={`Kelas ${currentClass.name} (${activeStudents.length} santri aktif)`}
                    icon={<FileSpreadsheet className="w-5 h-5 text-[#a6f94b] shrink-0" />}
                    maxWidthClass="max-w-2xl"
                  >
                    <div className="space-y-4">
                      <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
                            1. Ekspor Nilai (1 atau Multi-Mapel)
                          </p>
                          <div className="flex gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => setExportSubjectIds(classSubjects.map((s) => s.id))}
                              className="text-whi-primary font-semibold hover:underline"
                            >
                              Pilih Semua
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExportSubjectIds(selectedSubjectId ? [selectedSubjectId] : [])
                              }
                              className="text-slate-600 hover:underline"
                            >
                              Mapel Aktif Saja
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                          {classSubjects.map((sub) => (
                            <label
                              key={sub.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#d5e8d8] bg-white text-xs cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={exportSubjectIds.includes(sub.id)}
                                onChange={() => toggleExportSubject(sub.id)}
                                className="accent-whi-primary"
                              />
                              <span>{formatSubjectDisplayName(sub)}</span>
                            </label>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleExportGrades('xlsx')}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-whi-primary text-white text-xs font-semibold"
                          >
                            <FileDown className="w-4 h-4" />
                            <span>Unduh XLSX ({exportSubjectIds.length} Mapel)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportGrades('csv')}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#d5e8d8] hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold"
                          >
                            <FileDown className="w-4 h-4 text-[#1b7e3c]" />
                            <span>Unduh CSV ({exportSubjectIds.length} Mapel)</span>
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#0f4624]">
                            2. Impor Massal Nilai (.XLSX / .CSV)
                          </p>
                          <input
                            ref={gradeFileInputRef}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) => {
                              handleImportGradeFile(e);
                              setShowExportPanel(false);
                            }}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => gradeFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold shadow-xs"
                          >
                            <FileUp className="w-4 h-4" />
                            <span>Pilih File Excel / CSV</span>
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Gunakan file template hasil Ekspor di atas agar kolom NIS dan jenis ujian otomatis cocok.
                        </p>
                      </div>
                    </div>
                  </EcoModal>

                  {/* Pratinjau Impor Nilai */}
                  {gradeImportPreview && (
                    <div className="bg-white rounded-xl border-2 border-whi-primary p-5 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="font-bold text-slate-900">Pratinjau Impor Nilai</h2>
                          <p className="text-xs text-slate-500">
                            Kolom cocok: <strong>{gradeImportPreview.matchedColumnsCount}</strong> •
                            Baris siap simpan:{' '}
                            <strong className="text-emerald-700">
                              {gradeImportPreview.rows.filter((r) => r.validToImport).length}
                            </strong>{' '}
                            • Bermasalah:{' '}
                            <strong className="text-rose-700">
                              {gradeImportPreview.rows.filter((r) => !r.validToImport).length}
                            </strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGradeImportPreview(null)}
                          className="p-1 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      {gradeImportPreview.unrecognizedHeaders.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                          Kolom tidak dikenali (dilewati):{' '}
                          {gradeImportPreview.unrecognizedHeaders.join(', ')}
                        </div>
                      )}

                      <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <tr>
                              <th className="py-2 px-3">Baris</th>
                              <th className="py-2 px-3">NIS</th>
                              <th className="py-2 px-3">Nama Santri</th>
                              <th className="py-2 px-3">Mapel Terbaca</th>
                              <th className="py-2 px-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {gradeImportPreview.rows.map((r) => (
                              <tr key={r.rowNumber} className={r.validToImport ? '' : 'bg-rose-50/60'}>
                                <td className="py-2 px-3">{r.rowNumber}</td>
                                <td className="py-2 px-3 font-mono">{r.nis}</td>
                                <td className="py-2 px-3 font-semibold">{r.studentName}</td>
                                <td className="py-2 px-3">
                                  {r.gradePayloads
                                    .map((p) => {
                                      const compSummary = activeComponents
                                        .map(
                                          (c) =>
                                            `${c.label}: ${p.component_scores[c.code] ?? '—'}`
                                        )
                                        .join(', ');
                                      return `${p.subject_label} (${compSummary} → Akhir: ${p.final_score ?? '—'})`;
                                    })
                                    .join(' | ') || '—'}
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

                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={
                            saving ||
                            gradeImportPreview.rows.filter((r) => r.validToImport).length === 0
                          }
                          onClick={() => {
                            const validCount = gradeImportPreview.rows.filter((r) => r.validToImport).length;
                            setConfirmDialog({
                              title: 'Konfirmasi Simpan Impor Nilai',
                              message: `Simpan hasil impor nilai Excel untuk ${validCount} santri yang valid?`,
                              confirmLabel: 'Ya, Simpan Hasil Impor',
                              onConfirm: handleCommitGradeImport,
                            });
                          }}
                          className="px-4 py-2 rounded-lg bg-whi-primary text-white text-sm font-semibold disabled:opacity-50"
                        >
                          {saving ? 'Menyimpan...' : 'Simpan Hasil Impor Nilai'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setGradeImportPreview(null)}
                          className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Set Semua Nilai per Jenis Ujian & Visibilitas */}
                  {activeComponents.length > 0 && (
                    <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#0f4624]">
                          Set Semua:
                        </span>
                        <select
                          value={bulkExamCode}
                          onChange={(e) => setBulkExamCode(e.target.value)}
                          className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                        >
                          {activeComponents.map((comp) => (
                            <option key={comp.code} value={comp.code}>
                              {comp.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          value={bulkExamScore}
                          onChange={(e) => setBulkExamScore(e.target.value)}
                          onWheel={(e) => e.currentTarget.blur()}
                          placeholder="0 - 100"
                          title="Kosongkan angka lalu klik Set Semua untuk mereset kolom ujian tersebut"
                          className="no-spinner w-20 rounded-lg border border-emerald-200 bg-white px-2 py-1.5 text-xs text-center font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const compLabel =
                              activeComponents.find((c) => c.code === bulkExamCode)?.label ?? bulkExamCode;
                            const valText =
                              bulkExamScore.trim() === ''
                                ? 'kosong (reset)'
                                : `"${bulkExamScore.trim()}"`;
                            setConfirmDialog({
                              title: 'Konfirmasi Set Semua Nilai',
                              message: `Terapkan nilai ${compLabel} menjadi ${valText} untuk semua (${activeStudents.length}) santri?`,
                              confirmLabel: 'Ya, Terapkan',
                              onConfirm: handleApplyAllForExam,
                            });
                          }}
                          title="Kosongkan angka lalu klik Set Semua untuk mereset kolom ujian tersebut"
                          className="px-3 py-1.5 rounded-lg bg-[#0f4624] hover:bg-[#0b351b] text-white text-xs font-semibold"
                        >
                          Set Semua ({activeStudents.length})
                        </button>
                      </div>

                      {enableScoreVisibilityControl ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#0f4624]">
                            Visibilitas:
                          </span>
                          <button
                            type="button"
                            onClick={handleShowAllVisibility}
                            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-semibold"
                          >
                            Tampilkan Semua
                          </button>
                          <button
                            type="button"
                            onClick={handleOpenVisibilityModal}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-xs font-semibold"
                          >
                            Tampilkan Beberapa
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Kosongkan angka lalu klik Set Semua untuk mereset kolom ujian tersebut.
                        </span>
                      )}
                    </div>
                  )}

                  {/* Tabel Input Manual Nilai */}
                  <div className="bg-white rounded-xl border border-emerald-100 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                      {(() => {
                        const sortedActiveStudents = sortRowsBy(
                          filteredActiveStudents,
                          gradeSortDir,
                          (st) => {
                            const draft = scoreDrafts[st.id] ?? {};
                            if (gradeSortKey === 'nis') return st.nis;
                            if (gradeSortKey === 'full_name') return st.full_name;
                            if (gradeSortKey === 'gender') return st.gender;
                            if (gradeSortKey.startsWith('comp:')) {
                              const code = gradeSortKey.slice(5);
                              return draft[code] ?? null;
                            }
                            const finalScore = calculateFinalScore(
                              draft,
                              effectiveExamSettings.components,
                              effectiveExamSettings.calculation_mode,
                              {
                                hiddenComponents: getEffectiveHiddenMap(st.id),
                                hiddenCalculation: hiddenScoreCalculation,
                              }
                            );
                            if (gradeSortKey === 'final_score') return finalScore;
                            const { predicate, description } = resolvePredicate(
                              finalScore,
                              effectiveExamSettings.predicate_rules
                            );
                            if (gradeSortKey === 'predicate') return predicate ?? '';
                            if (gradeSortKey === 'note') return description ?? '';
                            return st.full_name;
                          }
                        );
                        return (
                          <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                              <tr>
                                <th className="py-3 px-3 w-12">No</th>
                                <th className="py-3 px-3 w-24">
                                  <SortableHeader
                                    label="NIS"
                                    active={gradeSortKey === 'nis'}
                                    dir={gradeSortDir}
                                    onClick={() => toggleGradeSort('nis')}
                                  />
                                </th>
                                <th className="py-3 px-3 min-w-[180px]">
                                  <SortableHeader
                                    label="Nama Santri"
                                    active={gradeSortKey === 'full_name'}
                                    dir={gradeSortDir}
                                    onClick={() => toggleGradeSort('full_name')}
                                  />
                                </th>
                                <th className="py-3 px-3 text-center w-16">
                                  <SortableHeader
                                    label="L/P"
                                    active={gradeSortKey === 'gender'}
                                    dir={gradeSortDir}
                                    onClick={() => toggleGradeSort('gender')}
                                    className="mx-auto"
                                  />
                                </th>
                                {activeComponents.map((comp) => (
                                  <th key={comp.code} className="py-3 px-3 text-center w-28">
                                    <button
                                      type="button"
                                      onClick={() => toggleGradeSort(`comp:${comp.code}`)}
                                      className="w-full text-center hover:text-whi-dark cursor-pointer"
                                    >
                                      <div>{comp.label}</div>
                                      {effectiveExamSettings.calculation_mode === 'WEIGHTED' && (
                                        <div className="text-[10px] font-normal text-whi-primary">
                                          Bobot {comp.weight}%
                                        </div>
                                      )}
                                    </button>
                                  </th>
                                ))}
                                <th className="py-3 px-3 text-center w-24 bg-whi-soft/60">
                                  <SortableHeader
                                    label="Nilai Akhir"
                                    active={gradeSortKey === 'final_score'}
                                    dir={gradeSortDir}
                                    onClick={() => toggleGradeSort('final_score')}
                                    className="mx-auto"
                                  />
                                </th>
                                <th className="py-3 px-3 text-center w-20 bg-whi-soft/60">
                                  <SortableHeader
                                    label="Predikat"
                                    active={gradeSortKey === 'predicate'}
                                    dir={gradeSortDir}
                                    onClick={() => toggleGradeSort('predicate')}
                                    className="mx-auto"
                                  />
                                </th>
                                <th className="py-3 px-3 min-w-[150px] bg-whi-soft/60">
                                  <SortableHeader
                                    label="Keterangan"
                                    active={gradeSortKey === 'note'}
                                    dir={gradeSortDir}
                                    onClick={() => toggleGradeSort('note')}
                                  />
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {sortedActiveStudents.length === 0 ? (
                                <tr>
                                  <td
                                    colSpan={6 + effectiveExamSettings.components.filter((c) => c.active).length}
                                    className="py-8 text-center text-xs text-slate-500"
                                  >
                                    Santri tidak ditemukan sesuai kata kunci pencarian.
                                  </td>
                                </tr>
                              ) : (
                                sortedActiveStudents.map((st, idx) => {
                                  const isResidu = residuIds.has(st.id);
                                  const draft = scoreDrafts[st.id] ?? {};
                                  const finalScore = calculateFinalScore(
                                    draft,
                                    effectiveExamSettings.components,
                                    effectiveExamSettings.calculation_mode,
                                    {
                                      hiddenComponents: getEffectiveHiddenMap(st.id),
                                      hiddenCalculation: hiddenScoreCalculation,
                                    }
                                  );
                                  const { predicate, description } = resolvePredicate(
                                    finalScore,
                                    effectiveExamSettings.predicate_rules
                                  );

                                  return (
                                    <tr
                                      key={st.id}
                                      className={isResidu ? 'bg-rose-50/40' : 'hover:bg-whi-soft/30'}
                                    >
                                      <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                                        {st.nis}
                                      </td>
                                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span>{st.full_name}</span>
                                          {showUncollectedCardLabel && !examCardTakenByStudentId.get(st.id) && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                              Belum Ambil Kartu
                                            </span>
                                          )}
                                          {isResidu && (
                                            <span
                                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200"
                                              title="Santri RESIDU tidak bisa ikut ujian & tidak bisa input E-Raport"
                                            >
                                              <AlertTriangle className="w-3 h-3" />
                                              RESIDU (Tidak Bisa Input Nilai)
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-3 text-center">
                                        <span
                                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${st.gender === 'L'
                                            ? 'bg-sky-50 text-sky-700'
                                            : 'bg-pink-50 text-pink-700'
                                            }`}
                                        >
                                          {st.gender}
                                        </span>
                                      </td>
                                      {activeComponents.map((comp, compIdx) => {
                                        const rawVal = draft[comp.code];
                                        const redThreshold =
                                          effectiveExamSettings.red_score_threshold === null
                                            ? null
                                            : (effectiveExamSettings.red_score_threshold ?? 50);
                                        const isHiddenByCard =
                                          !examCardTakenByStudentId.get(st.id) &&
                                          (uncollectedHiddenComponents.includes('ALL') ||
                                            uncollectedHiddenComponents.includes(comp.code));
                                        const isHidden =
                                          isHiddenByCard ||
                                          Boolean(hiddenDrafts[st.id]?.[comp.code]);
                                        const isRed =
                                          typeof rawVal === 'number' &&
                                          redThreshold !== null &&
                                          rawVal < redThreshold;
                                        const hiddenClass = isHidden
                                          ? hiddenScoreColor === 'RED'
                                            ? 'border-rose-300 bg-rose-50/60 text-rose-500'
                                            : 'border-slate-300 bg-slate-100 text-slate-400'
                                          : isRed
                                            ? 'border-rose-300 bg-rose-50/40 text-rose-600 font-bold'
                                            : 'border-slate-300';
                                        const moveVertical = (delta: number) => {
                                          let nextRow = idx + delta;
                                          while (nextRow >= 0 && nextRow < sortedActiveStudents.length) {
                                            const target = document.querySelector<HTMLInputElement>(
                                              `input[data-grade-row="${nextRow}"][data-grade-col="${compIdx}"]:not(:disabled)`
                                            );
                                            if (target) {
                                              target.focus();
                                              target.select();
                                              break;
                                            }
                                            nextRow += delta;
                                          }
                                        };
                                        return (
                                          <td key={comp.code} className="py-2 px-3 text-center">
                                            <div className="inline-flex items-center justify-center gap-1.5">
                                              <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                step="0.5"
                                                disabled={isResidu}
                                                data-grade-row={idx}
                                                data-grade-col={compIdx}
                                                value={rawVal ?? ''}
                                                onChange={(e) =>
                                                  handleScoreChange(st.id, comp.code, e.target.value)
                                                }
                                                onWheel={(e) => e.currentTarget.blur()}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'ArrowDown' || e.key === 'Enter') {
                                                    e.preventDefault();
                                                    moveVertical(1);
                                                  } else if (e.key === 'ArrowUp') {
                                                    e.preventDefault();
                                                    moveVertical(-1);
                                                  }
                                                }}
                                                placeholder={isResidu ? 'RESIDU' : '0-100'}
                                                className={`no-spinner w-20 text-center rounded-lg border px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-whi-primary disabled:bg-rose-50 disabled:text-rose-400 disabled:cursor-not-allowed ${hiddenClass}`}
                                              />
                                              {enableScoreVisibilityControl && (
                                                <input
                                                  type="checkbox"
                                                  tabIndex={-1}
                                                  checked={!isHidden}
                                                  disabled={isResidu || isHiddenByCard}
                                                  onChange={(e) => {
                                                    if (isHiddenByCard) return;
                                                    const show = e.target.checked;
                                                    markTabDirty('grades');
                                                    setHiddenDrafts((prev) => ({
                                                      ...prev,
                                                      [st.id]: {
                                                        ...(prev[st.id] ?? {}),
                                                        [comp.code]: !show,
                                                      },
                                                    }));
                                                  }}
                                                  title={
                                                    isHiddenByCard
                                                      ? 'Diblokir karena santri Belum Mengambil Kartu Ujian'
                                                      : isHidden
                                                        ? 'Nilai disembunyikan (centang untuk tampilkan)'
                                                        : 'Nilai ditampilkan (hapus centang untuk sembunyikan)'
                                                  }
                                                  className="w-4 h-4 accent-whi-primary cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                                />
                                              )}
                                            </div>
                                          </td>
                                        );
                                      })}
                                      <td
                                        className={`py-2.5 px-3 text-center font-bold bg-whi-soft/30 ${finalScore !== null &&
                                          (effectiveExamSettings.red_score_threshold === null
                                            ? false
                                            : finalScore <
                                            (effectiveExamSettings.red_score_threshold ?? 50))
                                          ? 'text-rose-600'
                                          : 'text-whi-dark'
                                          }`}
                                      >
                                        {finalScore !== null ? finalScore : '—'}
                                      </td>
                                      <td className="py-2.5 px-3 text-center font-bold text-whi-primary bg-whi-soft/30">
                                        {predicate ?? '—'}
                                      </td>
                                      <td className="py-2.5 px-3 text-xs text-slate-600 bg-whi-soft/30">
                                        {description ?? '—'}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        );
                      })()}
                    </div>

                    <div className="p-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
                      <div className="flex items-center gap-2 text-xs">
                        {isGradeLocked ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-semibold border border-amber-200">
                            <Lock className="w-3.5 h-3.5" />
                            Nilai Mapel Terkunci
                            {currentLock?.locked_by_name ? ` oleh ${currentLock.locked_by_name}` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 font-medium border border-emerald-200">
                            <Unlock className="w-3.5 h-3.5" />
                            Status: Terbuka (Dapat Diisi/Diubah)
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(!isGradeLocked || canUnlockGrade) && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={handleToggleGradeLock}
                            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold border transition-colors ${isGradeLocked
                              ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                          >
                            {isGradeLocked ? (
                              <>
                                <Unlock className="w-4 h-4" />
                                <span>Buka Kunci Nilai</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-4 h-4" />
                                <span>Kunci Nilai</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Kolom Pencarian Santri untuk Input Aspek Target, Catatan, & Kenaikan/Kelulusan */}
          {activeTab !== 'grades' && (
            <div className="bg-white rounded-xl border border-emerald-100 p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
                {activeTab === 'targets' && (
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <label className="text-xs font-semibold text-slate-600 shrink-0">
                      Pilih Aspek Target:
                    </label>
                    <select
                      value={selectedTargetAspectKey}
                      onChange={(e) => setSelectedTargetAspectKey(e.target.value)}
                      className="w-full sm:w-auto rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-[#0f4624] focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    >
                      <option value="ALL">Semua Aspek Target</option>
                      {targetAspectOrder
                        .filter((a) => a.visible)
                        .map((a) => (
                          <option key={a.key} value={a.key}>
                            {a.label}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
                <div className="relative flex-1 min-w-[220px] sm:max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Cari nama atau NIS santri..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-whi-primary"
                  />
                  {studentSearch && (
                    <button
                      type="button"
                      onClick={() => setStudentSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      title="Hapus pencarian"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <span className="text-xs text-slate-500">
                Menampilkan <strong>{filteredActiveStudents.length}</strong> dari{' '}
                <strong>{activeStudents.length}</strong> santri aktif
              </span>
            </div>
          )}

          {/* TAB 2: ASPEK NILAI TARGET (WAJIB SEMUA KELAS) */}
          {activeTab === 'targets' && (
            <div className="space-y-4">
              <div className="bg-whi-soft border border-emerald-200 rounded-xl p-3.5 text-xs text-whi-dark">
                <strong>Aspek Nilai Target</strong> wajib diisi seragam di seluruh kelas (mengikuti urutan susunan di Layout Setting).
              </div>

              <datalist id="tashih-score-suggestions">
                <option value="A+" />
                <option value="A" />
                <option value="A-" />
                <option value="B+" />
                <option value="B" />
                <option value="B-" />
                <option value="C+" />
                <option value="C" />
                <option value="C-" />
                <option value="D" />
              </datalist>

              {filteredActiveStudents.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  Santri tidak ditemukan sesuai kata kunci pencarian.
                </div>
              ) : selectedTargetAspectKey !== 'ALL' ? (
                (() => {
                  const activeAspect = targetAspectOrder.find(
                    (a) => a.visible && a.key === selectedTargetAspectKey
                  );
                  if (!activeAspect) return null;
                  return (
                    <div
                      onKeyDown={(e) => {
                        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
                        const el = e.target as HTMLElement | null;
                        if (!el) return;
                        const rowAttr = el.getAttribute('data-target-row');
                        const colAttr = el.getAttribute('data-target-col');
                        if (rowAttr === null || !colAttr) return;
                        const currentRow = Number(rowAttr);
                        if (Number.isNaN(currentRow)) return;
                        e.preventDefault();
                        const delta = e.key === 'ArrowUp' ? -1 : 1;
                        let nextRow = currentRow + delta;
                        const container = e.currentTarget;
                        while (nextRow >= 0 && nextRow < filteredActiveStudents.length) {
                          const nextEl = container.querySelector<HTMLInputElement | HTMLSelectElement>(
                            `[data-target-row="${nextRow}"][data-target-col="${colAttr}"]:not(:disabled)`
                          );
                          if (nextEl) {
                            nextEl.focus();
                            if ('select' in nextEl && typeof nextEl.select === 'function') {
                              nextEl.select();
                            }
                            break;
                          }
                          nextRow += delta;
                        }
                      }}
                      className="bg-white rounded-xl border border-emerald-100 shadow-xs divide-y divide-slate-100 overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-whi-dark">
                        <span>{activeAspect.label}</span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {filteredActiveStudents.length} santri
                        </span>
                      </div>
                      {filteredActiveStudents.map((st, idx) => {
                        const d = targetDrafts[st.id] ?? DEFAULT_TARGET_DRAFT;
                        const updateField = <K extends keyof TargetDraft>(
                          key: K,
                          val: TargetDraft[K]
                        ) => {
                          markTabDirty('targets');
                          setTargetDrafts((prev) => ({
                            ...prev,
                            [st.id]: { ...(prev[st.id] ?? DEFAULT_TARGET_DRAFT), [key]: val },
                          }));
                        };
                        return (
                          <div
                            key={st.id}
                            className="p-3 sm:px-4 sm:py-2.5 flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4 hover:bg-whi-soft/20"
                          >
                            <div className="lg:w-64 shrink-0 flex items-center justify-between lg:block gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-5 h-5 rounded-full bg-whi-soft text-whi-dark text-[11px] font-bold flex items-center justify-center shrink-0">
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                                  {st.full_name}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 lg:mt-0.5 shrink-0">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {st.nis}
                                </span>
                                {showUncollectedCardLabel &&
                                  !examCardTakenByStudentId.get(st.id) && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                      Belum Ambil Kartu
                                    </span>
                                  )}
                              </div>
                            </div>

                            <div className="flex-1 min-w-0">
                              {activeAspect.key === 'tashihul_qur_an' && (
                                <div className="flex flex-col sm:flex-row gap-2">
                                  <input
                                    type="text"
                                    list="tashih-score-suggestions"
                                    data-target-row={idx}
                                    data-target-col="tashih_score"
                                    value={d.target_tashih_score}
                                    onChange={(e) =>
                                      updateField('target_tashih_score', e.target.value)
                                    }
                                    placeholder="Nilai (A+, B-, 80...)"
                                    className="w-full sm:w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                  />
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="tashih_note"
                                    value={d.target_tashih_note}
                                    onChange={(e) =>
                                      updateField('target_tashih_note', e.target.value)
                                    }
                                    placeholder="Catatan (misal: Tajwidnya perlu ditingkatkan lagi...)"
                                    className="w-full sm:flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              )}

                              {activeAspect.key === 'kitab' && (
                                <div className="flex flex-col sm:flex-row gap-2">
                                  <select
                                    data-target-row={idx}
                                    data-target-col="kitab_status"
                                    value={d.target_kitab_status}
                                    onChange={(e) =>
                                      updateField('target_kitab_status', e.target.value)
                                    }
                                    className="w-full sm:w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                  >
                                    <option value="LENGKAP">LENGKAP</option>
                                    <option value="SEBAGIAN LENGKAP">SEBAGIAN LENGKAP</option>
                                    <option value="BELUM LENGKAP">BELUM LENGKAP</option>
                                  </select>
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="kitab_note"
                                    value={d.target_kitab_note}
                                    onChange={(e) =>
                                      updateField('target_kitab_note', e.target.value)
                                    }
                                    placeholder="Rincian kitab yang sudah/belum lengkap..."
                                    className="w-full sm:flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              )}

                              {activeAspect.key === 'hafalan' && (
                                <div className="flex flex-col sm:flex-row gap-2">
                                  <input
                                    type="text"
                                    list="tashih-score-suggestions"
                                    data-target-row={idx}
                                    data-target-col="hafalan_score"
                                    value={d.target_hafalan_score}
                                    onChange={(e) =>
                                      updateField('target_hafalan_score', e.target.value)
                                    }
                                    placeholder="Nilai/Predikat (A+, B-, 80...)"
                                    className="w-full sm:w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                  />
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="hafalan_progress"
                                    value={d.target_hafalan_progress}
                                    onChange={(e) =>
                                      updateField('target_hafalan_progress', e.target.value)
                                    }
                                    placeholder="Capaian hafalan (misal: Nadzom Imriti Bait 1-100)"
                                    className="w-full sm:flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="hafalan_note"
                                    value={d.target_hafalan_note}
                                    onChange={(e) =>
                                      updateField('target_hafalan_note', e.target.value)
                                    }
                                    placeholder="Keterangan tambahan..."
                                    className="w-full sm:flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              )}

                              {activeAspect.key === 'keamanan' && (
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                  <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        data-target-row={idx}
                                        data-target-col="security_violation"
                                        checked={d.target_security_has_violation}
                                        onChange={(e) =>
                                          updateField(
                                            'target_security_has_violation',
                                            e.target.checked
                                          )
                                        }
                                        className="accent-whi-primary"
                                      />
                                      <span>Ada Pelanggaran</span>
                                    </label>
                                    {d.target_security_has_violation && (
                                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          data-target-row={idx}
                                          data-target-col="security_resolved"
                                          checked={d.target_security_resolved}
                                          onChange={(e) =>
                                            updateField(
                                              'target_security_resolved',
                                              e.target.checked
                                            )
                                          }
                                          className="accent-whi-primary"
                                        />
                                        <span>Selesai</span>
                                      </label>
                                    )}
                                  </div>
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="security_note"
                                    value={d.target_security_note}
                                    onChange={(e) =>
                                      updateField('target_security_note', e.target.value)
                                    }
                                    placeholder="Catatan pelanggaran / status denda (jika ada)..."
                                    className="w-full sm:flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              )}

                              {activeAspect.key === 'kehadiran' && (
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                  <div className="grid grid-cols-3 gap-1.5 shrink-0 sm:w-52">
                                    <label className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600">
                                      <span className="font-semibold">S</span>
                                      <input
                                        type="number"
                                        min={0}
                                        data-target-row={idx}
                                        data-target-col="attendance_sakit"
                                        value={d.target_attendance_sakit}
                                        onChange={(e) =>
                                          updateField(
                                            'target_attendance_sakit',
                                            Number(e.target.value)
                                          )
                                        }
                                        className="w-full text-xs font-semibold text-slate-900 focus:outline-none"
                                      />
                                    </label>
                                    <label className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600">
                                      <span className="font-semibold">I</span>
                                      <input
                                        type="number"
                                        min={0}
                                        data-target-row={idx}
                                        data-target-col="attendance_izin"
                                        value={d.target_attendance_izin}
                                        onChange={(e) =>
                                          updateField(
                                            'target_attendance_izin',
                                            Number(e.target.value)
                                          )
                                        }
                                        className="w-full text-xs font-semibold text-slate-900 focus:outline-none"
                                      />
                                    </label>
                                    <label className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600">
                                      <span className="font-semibold">A</span>
                                      <input
                                        type="number"
                                        min={0}
                                        data-target-row={idx}
                                        data-target-col="attendance_alpa"
                                        value={d.target_attendance_alpa}
                                        onChange={(e) =>
                                          updateField(
                                            'target_attendance_alpa',
                                            Number(e.target.value)
                                          )
                                        }
                                        className="w-full text-xs font-semibold text-slate-900 focus:outline-none"
                                      />
                                    </label>
                                  </div>
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="discipline_note"
                                    value={d.target_discipline_note}
                                    onChange={(e) =>
                                      updateField('target_discipline_note', e.target.value)
                                    }
                                    placeholder="Catatan kedisiplinan & ketertiban..."
                                    className="w-full sm:flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              )}

                              {!['tashihul_qur_an', 'kitab', 'hafalan', 'keamanan', 'kehadiran'].includes(
                                activeAspect.key
                              ) && (
                                <input
                                  type="text"
                                  data-target-row={idx}
                                  data-target-col={`custom_${activeAspect.key}`}
                                  value={d.custom_target_values?.[activeAspect.key] ?? ''}
                                  onChange={(e) =>
                                    updateField('custom_target_values', {
                                      ...(d.custom_target_values ?? {}),
                                      [activeAspect.key]: e.target.value,
                                    })
                                  }
                                  placeholder={`Isi capaian / keterangan ${activeAspect.label}...`}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              ) : (
                <div
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
                    const el = e.target as HTMLElement | null;
                    if (!el) return;
                    const rowAttr = el.getAttribute('data-target-row');
                    const colAttr = el.getAttribute('data-target-col');
                    if (rowAttr === null || !colAttr) return;
                    const currentRow = Number(rowAttr);
                    if (Number.isNaN(currentRow)) return;
                    e.preventDefault();
                    const delta = e.key === 'ArrowUp' ? -1 : 1;
                    let nextRow = currentRow + delta;
                    const container = e.currentTarget;
                    while (nextRow >= 0 && nextRow < filteredActiveStudents.length) {
                      const nextEl = container.querySelector<HTMLInputElement | HTMLSelectElement>(
                        `[data-target-row="${nextRow}"][data-target-col="${colAttr}"]:not(:disabled)`
                      );
                      if (nextEl) {
                        nextEl.focus();
                        if ('select' in nextEl && typeof nextEl.select === 'function') {
                          nextEl.select();
                        }
                        break;
                      }
                      nextRow += delta;
                    }
                  }}
                  className="space-y-3"
                >
                  {filteredActiveStudents.map((st, idx) => {
                  const d = targetDrafts[st.id] ?? DEFAULT_TARGET_DRAFT;
                  const updateField = <K extends keyof TargetDraft>(key: K, val: TargetDraft[K]) => {
                    markTabDirty('targets');
                    setTargetDrafts((prev) => ({
                      ...prev,
                      [st.id]: { ...(prev[st.id] ?? DEFAULT_TARGET_DRAFT), [key]: val },
                    }));
                  };

                  return (
                    <div
                      key={st.id}
                      className="bg-white rounded-xl border border-emerald-100 p-3.5 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-whi-soft text-whi-dark text-[11px] font-bold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-sm text-slate-900">{st.full_name}</span>
                          {showUncollectedCardLabel && !examCardTakenByStudentId.get(st.id) && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Belum Ambil Kartu
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs text-slate-500">NIS: {st.nis}</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {targetAspectOrder
                          .filter((a) => a.visible)
                          .map((aspect) => {
                            if (aspect.key === 'tashihul_qur_an') {
                              return (
                                <div
                                  key={aspect.key}
                                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-xs font-bold text-whi-dark">{aspect.label}</p>
                                    <span className="text-[10px] text-slate-500">
                                      Ujian Al-Qur&apos;an (Huruf / Angka)
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <div>
                                      <input
                                        type="text"
                                        list="tashih-score-suggestions"
                                        data-target-row={idx}
                                        data-target-col="tashih_score"
                                        value={d.target_tashih_score}
                                        onChange={(e) =>
                                          updateField('target_tashih_score', e.target.value)
                                        }
                                        placeholder="Nilai (A+, B-, 80...)"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                      />
                                    </div>
                                    <div className="sm:col-span-2">
                                      <input
                                        type="text"
                                        data-target-row={idx}
                                        data-target-col="tashih_note"
                                        value={d.target_tashih_note}
                                        onChange={(e) =>
                                          updateField('target_tashih_note', e.target.value)
                                        }
                                        placeholder="Catatan (Tajwidnya perlu ditingkatkan...)"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            if (aspect.key === 'kitab') {
                              return (
                                <div
                                  key={aspect.key}
                                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                                >
                                  <p className="text-xs font-bold text-whi-dark">{aspect.label}</p>
                                  <select
                                    data-target-row={idx}
                                    data-target-col="kitab_status"
                                    value={d.target_kitab_status}
                                    onChange={(e) =>
                                      updateField('target_kitab_status', e.target.value)
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                  >
                                    <option value="LENGKAP">LENGKAP</option>
                                    <option value="SEBAGIAN LENGKAP">SEBAGIAN LENGKAP</option>
                                    <option value="BELUM LENGKAP">BELUM LENGKAP</option>
                                  </select>
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="kitab_note"
                                    value={d.target_kitab_note}
                                    onChange={(e) =>
                                      updateField('target_kitab_note', e.target.value)
                                    }
                                    placeholder="Rincian kitab yang sudah/belum lengkap..."
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              );
                            }

                            if (aspect.key === 'hafalan') {
                              return (
                                <div
                                  key={aspect.key}
                                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-xs font-bold text-whi-dark">{aspect.label}</p>
                                    <span className="text-[10px] text-slate-500">
                                      Predikat / Angka &amp; Capaian
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <div>
                                      <input
                                        type="text"
                                        list="tashih-score-suggestions"
                                        data-target-row={idx}
                                        data-target-col="hafalan_score"
                                        value={d.target_hafalan_score}
                                        onChange={(e) =>
                                          updateField('target_hafalan_score', e.target.value)
                                        }
                                        placeholder="Nilai/Predikat (A+, B-...)"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                      />
                                    </div>
                                    <div className="sm:col-span-2">
                                      <input
                                        type="text"
                                        data-target-row={idx}
                                        data-target-col="hafalan_progress"
                                        value={d.target_hafalan_progress}
                                        onChange={(e) =>
                                          updateField('target_hafalan_progress', e.target.value)
                                        }
                                        placeholder="Capaian hafalan (misal: Nadzom Imriti Bait 1-100)"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                      />
                                    </div>
                                  </div>
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="hafalan_note"
                                    value={d.target_hafalan_note}
                                    onChange={(e) =>
                                      updateField('target_hafalan_note', e.target.value)
                                    }
                                    placeholder="Keterangan tambahan setoran hafalan..."
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              );
                            }

                            if (aspect.key === 'keamanan') {
                              return (
                                <div
                                  key={aspect.key}
                                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                                >
                                  <p className="text-xs font-bold text-whi-dark">{aspect.label}</p>
                                  <div className="flex flex-wrap gap-3 text-xs">
                                    <label className="inline-flex items-center gap-1.5">
                                      <input
                                        type="checkbox"
                                        data-target-row={idx}
                                        data-target-col="security_violation"
                                        checked={d.target_security_has_violation}
                                        onChange={(e) =>
                                          updateField(
                                            'target_security_has_violation',
                                            e.target.checked
                                          )
                                        }
                                        className="accent-whi-primary"
                                      />
                                      <span>Ada Catatan Pelanggaran</span>
                                    </label>
                                    {d.target_security_has_violation && (
                                      <label className="inline-flex items-center gap-1.5">
                                        <input
                                          type="checkbox"
                                          data-target-row={idx}
                                          data-target-col="security_resolved"
                                          checked={d.target_security_resolved}
                                          onChange={(e) =>
                                            updateField(
                                              'target_security_resolved',
                                              e.target.checked
                                            )
                                          }
                                          className="accent-whi-primary"
                                        />
                                        <span>Sudah Diselesaikan</span>
                                      </label>
                                    )}
                                  </div>
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="security_note"
                                    value={d.target_security_note}
                                    onChange={(e) =>
                                      updateField('target_security_note', e.target.value)
                                    }
                                    placeholder="Catatan pelanggaran / status denda (jika ada)..."
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              );
                            }

                            if (aspect.key === 'kehadiran') {
                              return (
                                <div
                                  key={aspect.key}
                                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                                >
                                  <p className="text-xs font-bold text-whi-dark">{aspect.label}</p>
                                  <div className="grid grid-cols-3 gap-2">
                                    <div>
                                      <label className="block text-[11px] text-slate-600 mb-0.5">
                                        Sakit
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        data-target-row={idx}
                                        data-target-col="attendance_sakit"
                                        value={d.target_attendance_sakit}
                                        onChange={(e) =>
                                          updateField(
                                            'target_attendance_sakit',
                                            Number(e.target.value)
                                          )
                                        }
                                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] text-slate-600 mb-0.5">
                                        Izin
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        data-target-row={idx}
                                        data-target-col="attendance_izin"
                                        value={d.target_attendance_izin}
                                        onChange={(e) =>
                                          updateField(
                                            'target_attendance_izin',
                                            Number(e.target.value)
                                          )
                                        }
                                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] text-slate-600 mb-0.5">
                                        Alpa
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        data-target-row={idx}
                                        data-target-col="attendance_alpa"
                                        value={d.target_attendance_alpa}
                                        onChange={(e) =>
                                          updateField(
                                            'target_attendance_alpa',
                                            Number(e.target.value)
                                          )
                                        }
                                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                      />
                                    </div>
                                  </div>
                                  <input
                                    type="text"
                                    data-target-row={idx}
                                    data-target-col="discipline_note"
                                    value={d.target_discipline_note}
                                    onChange={(e) =>
                                      updateField('target_discipline_note', e.target.value)
                                    }
                                    placeholder="Catatan kedisiplinan & ketertiban..."
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              );
                            }

                            const customVal = d.custom_target_values?.[aspect.key] ?? '';
                            return (
                              <div
                                key={aspect.key}
                                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                              >
                                <p className="text-xs font-bold text-whi-dark">{aspect.label}</p>
                                <input
                                  type="text"
                                  data-target-row={idx}
                                  data-target-col={`custom_${aspect.key}`}
                                  value={customVal}
                                  onChange={(e) =>
                                    updateField('custom_target_values', {
                                      ...(d.custom_target_values ?? {}),
                                      [aspect.key]: e.target.value,
                                    })
                                  }
                                  placeholder={`Isi capaian / keterangan ${aspect.label}...`}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  );
                })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CATATAN */}
          {activeTab === 'homeroom' && (
            <div className="bg-white rounded-xl border border-emerald-100 shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-emerald-50/60 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0f4624]">
                  Gaya Teks Catatan (Terapkan ke Semua):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    {['#1e293b', '#0f4624', '#1d4ed8', '#dc2626', '#b45309'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setBulkNoteColor(hex)}
                        title={`Pilih warna ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                          bulkNoteColor === hex ? 'border-slate-900 scale-110' : 'border-white shadow-xs'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={bulkNoteColor}
                      onChange={(e) => setBulkNoteColor(e.target.value)}
                      title="Pilih warna font bebas"
                      className="w-6 h-6 rounded border border-slate-300 bg-white cursor-pointer p-0.5"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setBulkNoteBold((b) => !b)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${
                      bulkNoteBold
                        ? 'bg-whi-primary text-white border-whi-primary'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkNoteItalic((i) => !i)}
                    className={`px-2.5 py-1 rounded-lg border text-xs italic font-semibold ${
                      bulkNoteItalic
                        ? 'bg-whi-primary text-white border-whi-primary'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, { color: string; bold: boolean; italic: boolean }> = {};
                      for (const st of activeStudents) {
                        next[st.id] = {
                          color: bulkNoteColor,
                          bold: bulkNoteBold,
                          italic: bulkNoteItalic,
                        };
                      }
                      markTabDirty('homeroom');
                      setNoteStyleDrafts(next);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#0f4624] hover:bg-[#0b351b] text-white text-xs font-semibold"
                  >
                    Terapkan ke Semua
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredActiveStudents.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Santri tidak ditemukan sesuai kata kunci pencarian.
                  </div>
                ) : (
                  filteredActiveStudents.map((st, idx) => {
                  const stStyle = noteStyleDrafts[st.id] ?? {
                    color: '#1e293b',
                    bold: false,
                    italic: false,
                  };
                  return (
                    <div key={st.id} className="p-4 flex flex-col md:flex-row md:items-start gap-3">
                      <div className="md:w-64 shrink-0">
                        <p className="text-xs text-slate-500 font-mono">
                          #{idx + 1} • {st.nis}
                        </p>
                        <p className="font-bold text-slate-900 text-sm flex flex-wrap items-center gap-1.5">
                          <span>{st.full_name}</span>
                          {showUncollectedCardLabel && !examCardTakenByStudentId.get(st.id) && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Belum Ambil Kartu
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {['#1e293b', '#0f4624', '#1d4ed8', '#dc2626', '#b45309'].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => {
                                markTabDirty('homeroom');
                                setNoteStyleDrafts((prev) => ({
                                  ...prev,
                                  [st.id]: { ...stStyle, color: hex },
                                }));
                              }}
                              style={{ backgroundColor: hex }}
                              className={`w-4 h-4 rounded-full border cursor-pointer ${
                                stStyle.color === hex ? 'border-slate-900 scale-110' : 'border-white shadow-2xs'
                              }`}
                              title={`Warna ${hex}`}
                            />
                          ))}
                          <input
                            type="color"
                            value={stStyle.color}
                            onChange={(e) => {
                              markTabDirty('homeroom');
                              setNoteStyleDrafts((prev) => ({
                                ...prev,
                                [st.id]: { ...stStyle, color: e.target.value },
                              }));
                            }}
                            title="Pilih warna font"
                            className="w-5 h-5 rounded border border-slate-300 bg-white cursor-pointer p-0"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              markTabDirty('homeroom');
                              setNoteStyleDrafts((prev) => ({
                                ...prev,
                                [st.id]: { ...stStyle, bold: !stStyle.bold },
                              }));
                            }}
                            className={`px-2 py-0.5 rounded border text-xs font-bold ${
                              stStyle.bold
                                ? 'bg-whi-primary text-white border-whi-primary'
                                : 'bg-white text-slate-600 border-slate-300'
                            }`}
                            title="Tebal (Bold)"
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              markTabDirty('homeroom');
                              setNoteStyleDrafts((prev) => ({
                                ...prev,
                                [st.id]: { ...stStyle, italic: !stStyle.italic },
                              }));
                            }}
                            className={`px-2 py-0.5 rounded border text-xs italic font-semibold ${
                              stStyle.italic
                                ? 'bg-whi-primary text-white border-whi-primary'
                                : 'bg-white text-slate-600 border-slate-300'
                            }`}
                            title="Miring (Italic)"
                          >
                            I
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={noteDrafts[st.id] ?? ''}
                          onChange={(e) => {
                            markTabDirty('homeroom');
                            setNoteDrafts((prev) => ({ ...prev, [st.id]: e.target.value }));
                          }}
                          style={{
                            color: stStyle.color,
                            fontWeight: stStyle.bold ? '700' : '400',
                            fontStyle: stStyle.italic ? 'italic' : 'normal',
                          }}
                          placeholder="Tulis catatan pembinaan, motivasi, dan evaluasi sikap/belajar santri..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-whi-primary"
                        />
                      </div>
                    </div>
                  );
                })
                )}
              </div>
            </div>
          )}

          {/* TAB 4: KENAIKAN KELAS / KELULUSAN */}
          {activeTab === 'decision' && (
            <div className="bg-white rounded-2xl border border-emerald-100/90 shadow-xs overflow-hidden">
              {!isSemester2 && (
                <div className="p-4 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs sm:text-sm">
                  <strong>Info Semester 1:</strong> Keputusan kenaikan kelas / kelulusan hanya diterbitkan pada <strong>Semester 2 (Genap)</strong>. Anda dapat mengaktifkan Semester 2 pada menu <em>Master Data → Semester &amp; Tahun</em>.
                </div>
              )}
              <div className="p-4 bg-whi-soft border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs text-whi-dark">
                  <p className="font-bold">
                    Keputusan Akhir Tahun —{' '}
                    {currentClass.is_final_grade ? 'Kelas Akhir (Kelulusan)' : 'Kenaikan Kelas'}
                  </p>
                  <p>Aktif khusus pada Semester 2 sesuai aturan Madin.</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {currentClass.is_final_grade ? (
                    <>
                      <button
                        type="button"
                        onClick={() => applyAllDecisions('LULUS')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-whi-dark text-xs font-semibold hover:bg-emerald-50"
                      >
                        Set Semua: LULUS
                      </button>
                      <button
                        type="button"
                        onClick={() => applyAllDecisions('BELUM LULUS')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                      >
                        Set Semua: BELUM LULUS
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => applyAllDecisions(suggestedPromotionText)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-whi-dark text-xs font-semibold hover:bg-emerald-50"
                      >
                        Set Semua: {suggestedPromotionText}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyAllDecisions(`TINGGAL DI KELAS ${currentClass.name.toUpperCase()}`)
                        }
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                      >
                        Set Semua: TINGGAL KELAS
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredActiveStudents.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Santri tidak ditemukan sesuai kata kunci pencarian.
                  </div>
                ) : (
                  filteredActiveStudents.map((st, idx) => (
                  <div
                    key={st.id}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-slate-500 font-mono">
                        #{idx + 1} • {st.nis}
                      </p>
                      <p className="font-bold text-slate-900 text-sm flex flex-wrap items-center gap-1.5">
                        <span>{st.full_name}</span>
                        {showUncollectedCardLabel && !examCardTakenByStudentId.get(st.id) && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            Belum Ambil Kartu
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 md:w-1/2">
                      {currentClass.is_final_grade ? (
                        <select
                          value={decisionDrafts[st.id] ?? ''}
                          onChange={(e) =>
                            setDecisionDrafts((prev) => ({ ...prev, [st.id]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                        >
                          <option value="">-- Pilih Keputusan --</option>
                          <option value="LULUS">LULUS</option>
                          <option value="BELUM LULUS">BELUM LULUS</option>
                        </select>
                      ) : (
                        <>
                          <select
                            value={
                              decisionDrafts[st.id]?.startsWith('NAIK')
                                ? 'NAIK'
                                : decisionDrafts[st.id]?.startsWith('TINGGAL')
                                  ? 'TINGGAL'
                                  : ''
                            }
                            onChange={(e) => {
                              const mode = e.target.value;
                              if (mode === 'NAIK') {
                                setDecisionDrafts((prev) => ({
                                  ...prev,
                                  [st.id]: suggestedPromotionText,
                                }));
                              } else if (mode === 'TINGGAL') {
                                setDecisionDrafts((prev) => ({
                                  ...prev,
                                  [st.id]: `TINGGAL DI KELAS ${currentClass.name.toUpperCase()}`,
                                }));
                              } else {
                                setDecisionDrafts((prev) => ({ ...prev, [st.id]: '' }));
                              }
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="">-- Pilih --</option>
                            <option value="NAIK">Naik Kelas</option>
                            <option value="TINGGAL">Tinggal Kelas</option>
                          </select>
                          <input
                            type="text"
                            value={decisionDrafts[st.id] ?? ''}
                            onChange={(e) =>
                              setDecisionDrafts((prev) => ({
                                ...prev,
                                [st.id]: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="NAIK KE KELAS ..."
                            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                          />
                        </>
                      )}
                    </div>
                  </div>
                ))
                )}
              </div>
            </div>
          )}
        </>
      )}
      {/* Modal Tampilkan Beberapa Nilai Ujian */}
      <EcoModal
        open={showVisibilityModal}
        onClose={() => setShowVisibilityModal(false)}
        title="Tampilkan Beberapa Nilai Ujian"
        subtitle="Pilih jenis ujian dan centang santri yang nilainya ingin ditampilkan di rapor."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-700">1. Pilih Jenis Ujian:</p>
            <div className="flex flex-wrap gap-2">
              {activeComponents.map((comp) => {
                const checked = visSelectedCompCodes.includes(comp.code);
                return (
                  <label
                    key={comp.code}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${checked
                      ? 'bg-whi-soft border-whi-primary text-whi-dark font-semibold'
                      : 'bg-white border-slate-200 text-slate-600'
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setVisSelectedCompCodes((prev) =>
                          e.target.checked
                            ? [...prev, comp.code]
                            : prev.filter((c) => c !== comp.code)
                        )
                      }
                      className="accent-whi-primary"
                    />
                    <span>{comp.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-700">
                2. Pilih Santri yang Ditampilkan ({visSelectedStudentIds.length}/{activeStudents.length}):
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisSelectedStudentIds(activeStudents.map((s) => s.id))}
                  className="text-[11px] font-semibold text-whi-primary hover:underline"
                >
                  Pilih Semua
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setVisSelectedStudentIds([])}
                  className="text-[11px] font-semibold text-slate-500 hover:underline"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={visStudentSearch}
                onChange={(e) => setVisStudentSearch(e.target.value)}
                placeholder="Cari nama atau NIS santri..."
                className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-whi-primary"
              />
            </div>

            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {activeStudents
                .filter((st) => {
                  const q = visStudentSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    st.full_name.toLowerCase().includes(q) ||
                    st.nis.toLowerCase().includes(q)
                  );
                })
                .map((st) => {
                  const checked = visSelectedStudentIds.includes(st.id);
                  return (
                    <label
                      key={st.id}
                      className="flex items-center justify-between px-3 py-2 hover:bg-slate-50 cursor-pointer text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setVisSelectedStudentIds((prev) =>
                              e.target.checked
                                ? [...prev, st.id]
                                : prev.filter((id) => id !== st.id)
                            )
                          }
                          className="accent-whi-primary"
                        />
                        <span className="font-semibold text-slate-800">{st.full_name}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">{st.nis}</span>
                    </label>
                  );
                })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowVisibilityModal(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={visSelectedCompCodes.length === 0}
              onClick={handleApplyPartialVisibility}
              className="px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold disabled:opacity-50"
            >
              Terapkan ke Tabel Nilai
            </button>
          </div>
        </div>
      </EcoModal>
      {/* Modal Konfirmasi Set / Simpan */}
      <EcoModal
        open={Boolean(confirmDialog)}
        onClose={() => setConfirmDialog(null)}
        title={confirmDialog?.title ?? 'Konfirmasi'}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">{confirmDialog?.message}</p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setConfirmDialog(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                const fn = confirmDialog?.onConfirm;
                setConfirmDialog(null);
                if (fn) void fn();
              }}
              className="px-4 py-2 rounded-lg bg-whi-primary hover:bg-whi-dark text-white text-xs font-semibold"
            >
              {confirmDialog?.confirmLabel ?? 'Ya, Lanjutkan'}
            </button>
          </div>
        </div>
      </EcoModal>
    </div>
  );
};
