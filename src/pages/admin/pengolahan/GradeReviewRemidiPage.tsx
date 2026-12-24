import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Filter,
  Lock,
  RotateCcw,
  Save,
  Search,
  Settings,
} from 'lucide-react';
import { EcoModal } from '../../../components/shared/EcoModal';
import { DEFAULT_EXAM_COMPONENTS, DEFAULT_PREDICATE_RULES } from '../../../constants';
import { useAuth } from '../../../context/AuthContext';
import { useAppData } from '../../../context/AppDataContext';
import { dataRepository } from '../../../repositories';
import type { SubjectGrade } from '../../../types';
import {
  calculateFinalScore,
  hasFilledSubjectGrade,
  resolvePredicate,
} from '../../../utils/gradeCalculator';

type QuickFilter = 'ALL' | 'REMEDI' | 'INCOMPLETE';
type RankColorKey = 'blue' | 'green' | 'yellow' | 'purple' | 'pink' | 'none';

interface ReviewRemidiPrefs {
  enableRankColors: boolean;
  rank1Color: RankColorKey;
  rank2Color: RankColorKey;
  rank3Color: RankColorKey;
  freezeGenderCol: boolean;
}

const DEFAULT_REVIEW_REMIDI_PREFS: ReviewRemidiPrefs = {
  enableRankColors: true,
  rank1Color: 'blue',
  rank2Color: 'green',
  rank3Color: 'yellow',
  freezeGenderCol: true,
};

const PREFS_STORAGE_KEY = 'rapdig_review_remidi_prefs';

const RANK_COLOR_PRESETS: Record<
  RankColorKey,
  { label: string; rowBg: string; hoverBg: string; badge: string; previewDot: string }
> = {
  blue: {
    label: 'Biru',
    rowBg: 'bg-sky-100',
    hoverBg: 'group-hover:bg-sky-200',
    badge: 'bg-sky-600 text-white',
    previewDot: 'bg-sky-400',
  },
  green: {
    label: 'Hijau',
    rowBg: 'bg-emerald-100',
    hoverBg: 'group-hover:bg-emerald-200',
    badge: 'bg-emerald-600 text-white',
    previewDot: 'bg-emerald-400',
  },
  yellow: {
    label: 'Kuning',
    rowBg: 'bg-amber-100',
    hoverBg: 'group-hover:bg-amber-200',
    badge: 'bg-amber-500 text-slate-950',
    previewDot: 'bg-amber-400',
  },
  purple: {
    label: 'Ungu',
    rowBg: 'bg-purple-100',
    hoverBg: 'group-hover:bg-purple-200',
    badge: 'bg-purple-600 text-white',
    previewDot: 'bg-purple-400',
  },
  pink: {
    label: 'Merah Muda',
    rowBg: 'bg-rose-100',
    hoverBg: 'group-hover:bg-rose-200',
    badge: 'bg-rose-600 text-white',
    previewDot: 'bg-rose-400',
  },
  none: {
    label: 'Tanpa Warna',
    rowBg: '',
    hoverBg: '',
    badge: 'bg-slate-200 text-slate-800',
    previewDot: 'bg-slate-200',
  },
};

function loadReviewRemidiPrefs(): ReviewRemidiPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_REVIEW_REMIDI_PREFS;
    return { ...DEFAULT_REVIEW_REMIDI_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_REVIEW_REMIDI_PREFS;
  }
}

function shortCompLabel(code: string, label: string): string {
  const clean = (label || code).trim().toUpperCase();
  if (clean.startsWith('MUS')) return 'MUS';
  if (clean.startsWith('KAT')) return 'KAT';
  return clean.slice(0, 4);
}

export const GradeReviewRemidiPage: React.FC = () => {
  const { user, canAccessClass } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const {
    activePeriod,
    classes,
    students,
    subjects,
    subjectGrades,
    reportRecords,
    examSettings,
    gradeLocks,
    mergeSubjectGrades,
  } = useAppData();

  const [prefs, setPrefs] = useState<ReviewRemidiPrefs>(loadReviewRemidiPrefs);
  const [showPrefsModal, setShowPrefsModal] = useState(false);
  const [viewMode, setViewMode] = useState<'UJIAN' | 'HASIL'>('UJIAN');

  const updatePrefs = (patch: Partial<ReviewRemidiPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const visibleClasses = useMemo(
    () => classes.filter((c) => c.is_active && canAccessClass(c.id)),
    [classes, canAccessClass]
  );

  const [selectedClassId, setSelectedClassId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Draft: `${studentId}::${subjectId}` -> { componentCode: number | null }
  const [draftScores, setDraftScores] = useState<Record<string, Record<string, number | null>>>({});
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (visibleClasses.length > 0 && !visibleClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(visibleClasses[0].id);
    }
  }, [visibleClasses, selectedClassId]);

  const currentClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? null,
    [classes, selectedClassId]
  );

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.class_id === selectedClassId && s.active_status === 'AKTIF')
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, selectedClassId]
  );

  const activeSubjects = useMemo(
    () =>
      subjects
        .filter((s) => s.class_id === selectedClassId && s.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [subjects, selectedClassId]
  );

  const allComponents = examSettings?.components ?? DEFAULT_EXAM_COMPONENTS;
  const activeComponents = useMemo(
    () => [...allComponents].filter((c) => c.active).sort((a, b) => a.sort_order - b.sort_order),
    [allComponents]
  );
  const calculationMode = examSettings?.calculation_mode ?? 'AVERAGE';
  const predicateRules = examSettings?.predicate_rules ?? DEFAULT_PREDICATE_RULES;
  const redThreshold =
    examSettings?.red_score_threshold === null
      ? null
      : (examSettings?.red_score_threshold ?? 50);
  const hiddenCalculation = examSettings?.hidden_score_calculation ?? 'INCLUDE';
  const uncollectedHidden = examSettings?.uncollected_card_hidden_components ?? [];
  const hideAllUncollected = uncollectedHidden.includes('ALL');

  const gradeByPair = useMemo(() => {
    const map = new Map<string, SubjectGrade>();
    for (const g of subjectGrades) {
      if (g.period_id === activePeriod?.id && g.class_id === selectedClassId) {
        map.set(`${g.student_id}::${g.subject_id}`, g);
      }
    }
    return map;
  }, [subjectGrades, activePeriod?.id, selectedClassId]);

  const examCardTakenSet = useMemo(() => {
    const set = new Set<string>();
    for (const r of reportRecords) {
      if (r.period_id === activePeriod?.id && r.exam_card_taken === true) {
        set.add(r.student_id);
      }
    }
    return set;
  }, [reportRecords, activePeriod?.id]);

  const lockedSubjectIds = useMemo(() => {
    const set = new Set<string>();
    if (isSuperAdmin || !activePeriod) return set;
    for (const lk of gradeLocks) {
      if (lk.period_id === activePeriod.id && lk.class_id === selectedClassId && lk.is_locked) {
        set.add(lk.subject_id);
      }
    }
    return set;
  }, [gradeLocks, activePeriod, selectedClassId, isSuperAdmin]);

  // Reset drafts saat pindah kelas / periode atau setelah data tersimpan
  useEffect(() => {
    if (!activePeriod || !selectedClassId) {
      setDraftScores({});
      setDirtyKeys(new Set());
      return;
    }
    const next: Record<string, Record<string, number | null>> = {};
    for (const st of activeStudents) {
      for (const sub of activeSubjects) {
        const pairKey = `${st.id}::${sub.id}`;
        const existing = gradeByPair.get(pairKey);
        const compMap: Record<string, number | null> = {};
        for (const comp of activeComponents) {
          const raw =
            existing?.component_scores?.[comp.code] ??
            (comp.code === 'KATABAH' ? existing?.component_scores?.['KITABAH'] : undefined);
          compMap[comp.code] = typeof raw === 'number' && !Number.isNaN(raw) ? raw : null;
        }
        next[pairKey] = compMap;
      }
    }
    setDraftScores(next);
    setDirtyKeys(new Set());
  }, [activePeriod, selectedClassId, activeStudents, activeSubjects, activeComponents, gradeByPair]);

  const getEffectiveHiddenMap = (studentId: string, existing?: SubjectGrade): Record<string, boolean> => {
    const hiddenMap: Record<string, boolean> = { ...(existing?.hidden_components ?? {}) };
    if (!examCardTakenSet.has(studentId) && uncollectedHidden.length > 0) {
      for (const comp of activeComponents) {
        if (hideAllUncollected || uncollectedHidden.includes(comp.code)) {
          hiddenMap[comp.code] = true;
        }
      }
    }
    return hiddenMap;
  };

  const handleCellChange = (
    studentId: string,
    subjectId: string,
    compCode: string,
    rawValue: string
  ) => {
    setError(null);
    setSuccessMsg(null);
    const pairKey = `${studentId}::${subjectId}`;
    let parsed: number | null = null;
    if (rawValue.trim() !== '') {
      const n = Number(rawValue);
      if (!Number.isNaN(n)) {
        parsed = Math.max(0, Math.min(100, n));
      }
    }
    setDraftScores((prev) => ({
      ...prev,
      [pairKey]: {
        ...(prev[pairKey] ?? {}),
        [compCode]: parsed,
      },
    }));
    setDirtyKeys((prev) => {
      const next = new Set(prev);
      next.add(pairKey);
      return next;
    });
  };

  const handleResetDrafts = () => {
    if (!activePeriod || !selectedClassId) return;
    const next: Record<string, Record<string, number | null>> = {};
    for (const st of activeStudents) {
      for (const sub of activeSubjects) {
        const pairKey = `${st.id}::${sub.id}`;
        const existing = gradeByPair.get(pairKey);
        const compMap: Record<string, number | null> = {};
        for (const comp of activeComponents) {
          const raw =
            existing?.component_scores?.[comp.code] ??
            (comp.code === 'KATABAH' ? existing?.component_scores?.['KITABAH'] : undefined);
          compMap[comp.code] = typeof raw === 'number' && !Number.isNaN(raw) ? raw : null;
        }
        next[pairKey] = compMap;
      }
    }
    setDraftScores(next);
    setDirtyKeys(new Set());
    setError(null);
    setSuccessMsg(null);
  };

  // Hitung data baris + rata-rata otomatis per mapel & keseluruhan
  const studentRows = useMemo(() => {
    return activeStudents.map((st) => {
      const isResidu = st.validation_status === 'RESIDU';
      let hasRedScore = false;
      let hasIncomplete = false;
      let totalSubjectAvg = 0;
      let filledSubjectCount = 0;

      const bySubject: Record<
        string,
        {
          scores: Record<string, number | null>;
          finalScore: number | null;
          isLocked: boolean;
          isDirty: boolean;
        }
      > = {};

      for (const sub of activeSubjects) {
        const pairKey = `${st.id}::${sub.id}`;
        const existing = gradeByPair.get(pairKey);
        const scores = draftScores[pairKey] ?? {};
        const hiddenMap = getEffectiveHiddenMap(st.id, existing);

        let allCompsFilled = activeComponents.length > 0;
        for (const comp of activeComponents) {
          const val = scores[comp.code] ?? null;
          if (typeof val !== 'number' || Number.isNaN(val)) {
            allCompsFilled = false;
          } else if (redThreshold !== null && val < redThreshold) {
            hasRedScore = true;
          }
        }
        if (!allCompsFilled) {
          hasIncomplete = true;
        }

        const hasAny = hasFilledSubjectGrade({ component_scores: scores, final_score: null });
        const finalScore = hasAny
          ? calculateFinalScore(scores, allComponents, calculationMode, {
              hiddenComponents: hiddenMap,
              hiddenCalculation,
            })
          : null;

        if (typeof finalScore === 'number') {
          totalSubjectAvg += finalScore;
          filledSubjectCount += 1;
          if (redThreshold !== null && finalScore < redThreshold) {
            hasRedScore = true;
          }
        }

        bySubject[sub.id] = {
          scores,
          finalScore,
          isLocked: lockedSubjectIds.has(sub.id),
          isDirty: dirtyKeys.has(pairKey),
        };
      }

      const overallAverage =
        filledSubjectCount > 0 ? Math.round((totalSubjectAvg / filledSubjectCount) * 100) / 100 : null;

      return {
        student: st,
        isResidu,
        hasRedScore,
        hasIncomplete,
        overallAverage,
        rank: null as number | null,
        bySubject,
      };
    });
  }, [
    activeStudents,
    activeSubjects,
    activeComponents,
    allComponents,
    calculationMode,
    hiddenCalculation,
    redThreshold,
    draftScores,
    gradeByPair,
    lockedSubjectIds,
    dirtyKeys,
    examCardTakenSet,
    uncollectedHidden,
    hideAllUncollected,
  ]);

  // Hitung peringkat (standard competition ranking 1, 2, 2, 4) berdasarkan overallAverage
  const rankedStudentRows = useMemo(() => {
    const scored = studentRows
      .filter((r) => typeof r.overallAverage === 'number')
      .sort((a, b) => (b.overallAverage ?? 0) - (a.overallAverage ?? 0));
    const rankMap = new Map<string, number>();
    let currentRank = 0;
    let lastAvg: number | null = null;
    for (let i = 0; i < scored.length; i++) {
      const avg = scored[i].overallAverage!;
      if (lastAvg === null || avg !== lastAvg) {
        currentRank = i + 1;
        lastAvg = avg;
      }
      rankMap.set(scored[i].student.id, currentRank);
    }
    return studentRows.map((r) => ({
      ...r,
      rank: rankMap.get(r.student.id) ?? null,
    }));
  }, [studentRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rankedStudentRows.filter((row) => {
      if (q) {
        const match =
          row.student.full_name.toLowerCase().includes(q) ||
          row.student.nis.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (quickFilter === 'REMEDI') return row.hasRedScore;
      if (quickFilter === 'INCOMPLETE') return row.hasIncomplete;
      return true;
    });
  }, [rankedStudentRows, searchQuery, quickFilter]);

  const summaryStats = useMemo(() => {
    const remediCount = studentRows.filter((r) => r.hasRedScore).length;
    const incompleteCount = studentRows.filter((r) => r.hasIncomplete).length;
    return {
      totalStudents: studentRows.length,
      remediCount,
      incompleteCount,
      dirtyCount: dirtyKeys.size,
    };
  }, [studentRows, dirtyKeys.size]);

  // Rata-rata kelas per kolom
  const columnAverages = useMemo(() => {
    const compAvg: Record<string, Record<string, number | null>> = {};
    const subjAvg: Record<string, number | null> = {};

    for (const sub of activeSubjects) {
      compAvg[sub.id] = {};
      for (const comp of activeComponents) {
        let sum = 0;
        let cnt = 0;
        for (const r of filteredRows) {
          const v = r.bySubject[sub.id]?.scores[comp.code];
          if (typeof v === 'number') {
            sum += v;
            cnt += 1;
          }
        }
        compAvg[sub.id][comp.code] = cnt > 0 ? Math.round((sum / cnt) * 10) / 10 : null;
      }

      let fSum = 0;
      let fCnt = 0;
      for (const r of filteredRows) {
        const f = r.bySubject[sub.id]?.finalScore;
        if (typeof f === 'number') {
          fSum += f;
          fCnt += 1;
        }
      }
      subjAvg[sub.id] = fCnt > 0 ? Math.round((fSum / fCnt) * 10) / 10 : null;
    }

    let oSum = 0;
    let oCnt = 0;
    for (const r of filteredRows) {
      if (typeof r.overallAverage === 'number') {
        oSum += r.overallAverage;
        oCnt += 1;
      }
    }
    const overall = oCnt > 0 ? Math.round((oSum / oCnt) * 100) / 100 : null;

    return { compAvg, subjAvg, overall };
  }, [activeSubjects, activeComponents, filteredRows]);

  const handleSaveChanges = async () => {
    if (!activePeriod || !selectedClassId || dirtyKeys.size === 0) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payloads: Array<
        Partial<SubjectGrade> & { period_id: string; student_id: string; subject_id: string }
      > = [];

      for (const pairKey of dirtyKeys) {
        const [studentId, subjectId] = pairKey.split('::');
        const st = activeStudents.find((s) => s.id === studentId);
        if (!st || st.validation_status === 'RESIDU') continue;
        if (lockedSubjectIds.has(subjectId)) continue;

        const existing = gradeByPair.get(pairKey);
        const scores = {
          ...(existing?.component_scores ?? {}),
          ...(draftScores[pairKey] ?? {}),
        };
        if ('KATABAH' in scores && 'KITABAH' in scores) {
          delete scores['KITABAH'];
        }
        const hiddenMap = getEffectiveHiddenMap(studentId, existing);
        const hasAny = hasFilledSubjectGrade({ component_scores: scores, final_score: null });
        const finalScore = hasAny
          ? calculateFinalScore(scores, allComponents, calculationMode, {
              hiddenComponents: hiddenMap,
              hiddenCalculation,
            })
          : null;
        const { predicate, description } = resolvePredicate(finalScore, predicateRules);

        payloads.push({
          ...(existing?.id ? { id: existing.id } : {}),
          period_id: activePeriod.id,
          class_id: selectedClassId,
          student_id: studentId,
          subject_id: subjectId,
          component_scores: scores,
          hidden_components: existing?.hidden_components ?? {},
          final_score: finalScore,
          predicate,
          description,
          updated_by: user?.id ?? null,
        });
      }

      if (payloads.length === 0) {
        setError('Tidak ada perubahan nilai valid yang dapat disimpan.');
        setSaving(false);
        return;
      }

      await dataRepository.batchUpsert('subject_grades', payloads, (ex, inc) =>
        Boolean(
          ex.period_id === inc.period_id &&
            ex.student_id === inc.student_id &&
            ex.subject_id === inc.subject_id
        )
      );

      // Langsung sinkronkan ke memori aplikasi agar tampilan & Input Nilai langsung berubah tanpa menunggu reload
      mergeSubjectGrades(payloads);
      setDirtyKeys(new Set());
      setSuccessMsg(`Berhasil menyimpan ${payloads.length} perubahan nilai remidi/review.`);

      // Catat log aktivitas di latar belakang agar tidak memperlambat UI
      void dataRepository
        .logActivity(
          'REMIDI_GRADES',
          `Review & Remidi Nilai kelas ${currentClass?.name ?? ''} (${payloads.length} entri nilai diperbarui).`
        )
        .catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan nilai.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = () => {
    if (!currentClass || activeSubjects.length === 0) return;

    const isHasilOnly = viewMode === 'HASIL';
    const topHeaders: string[] = ['NO', 'NIS', 'NAMA SANTRI', 'L/P'];
    const subHeaders: string[] = ['', '', '', ''];
    const merges: XLSX.Range[] = isHasilOnly
      ? []
      : [
          { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } },
          { s: { r: 0, c: 1 }, e: { r: 1, c: 1 } },
          { s: { r: 0, c: 2 }, e: { r: 1, c: 2 } },
          { s: { r: 0, c: 3 }, e: { r: 1, c: 3 } },
        ];

    let colOffset = 4;
    const colsPerSubject = isHasilOnly ? 1 : activeComponents.length + 1;
    for (const sub of activeSubjects) {
      topHeaders.push(sub.subject_name.toUpperCase());
      if (!isHasilOnly) {
        for (let i = 1; i < colsPerSubject; i++) {
          topHeaders.push('');
        }
        merges.push({
          s: { r: 0, c: colOffset },
          e: { r: 0, c: colOffset + colsPerSubject - 1 },
        });
        for (const comp of activeComponents) {
          subHeaders.push(shortCompLabel(comp.code, comp.label));
        }
        subHeaders.push('RATA');
      }
      colOffset += colsPerSubject;
    }

    topHeaders.push('RATA-RATA', 'RANK');
    if (!isHasilOnly) {
      subHeaders.push('', '');
      merges.push(
        { s: { r: 0, c: colOffset }, e: { r: 1, c: colOffset } },
        { s: { r: 0, c: colOffset + 1 }, e: { r: 1, c: colOffset + 1 } }
      );
    }

    const dataRows = filteredRows.map((row, idx) => {
      const cells: (string | number)[] = [
        idx + 1,
        row.student.nis,
        row.student.full_name,
        row.student.gender,
      ];
      for (const sub of activeSubjects) {
        const cell = row.bySubject[sub.id];
        if (!isHasilOnly) {
          for (const comp of activeComponents) {
            const val = cell?.scores[comp.code];
            cells.push(typeof val === 'number' ? val : '');
          }
        }
        cells.push(typeof cell?.finalScore === 'number' ? cell.finalScore : '');
      }
      cells.push(typeof row.overallAverage === 'number' ? row.overallAverage : '');
      cells.push(row.rank !== null ? row.rank : '');
      return cells;
    });

    const sheetAoa = isHasilOnly
      ? [topHeaders, ...dataRows]
      : [topHeaders, subHeaders, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(sheetAoa);
    if (merges.length > 0) ws['!merges'] = merges;
    ws['!cols'] = [
      { wch: 5 },
      { wch: 13 },
      { wch: 28 },
      { wch: 6 },
      ...activeSubjects.flatMap(() =>
        isHasilOnly ? [{ wch: 12 }] : [...activeComponents.map(() => ({ wch: 7 })), { wch: 8 }]
      ),
      { wch: 11 },
      { wch: 8 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Review Remidi Nilai');
    const slug = currentClass.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    XLSX.writeFile(wb, `Review_Remidi_Nilai_${slug}_${ts}.xlsx`);
  };

  // Navigasi vertikal Excel-like (Panah Bawah / Enter / Panah Atas)
  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLTableSectionElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
    const el = e.target as HTMLElement | null;
    if (!el) return;
    const rowAttr = el.getAttribute('data-remidi-row');
    const colAttr = el.getAttribute('data-remidi-col');
    if (rowAttr === null || !colAttr) return;
    const currentRow = Number(rowAttr);
    if (Number.isNaN(currentRow)) return;
    e.preventDefault();
    const delta = e.key === 'ArrowUp' ? -1 : 1;
    let nextRow = currentRow + delta;
    const container = e.currentTarget;
    while (nextRow >= 0 && nextRow < filteredRows.length) {
      const target = container.querySelector<HTMLInputElement>(
        `input[data-remidi-row="${nextRow}"][data-remidi-col="${colAttr}"]:not(:disabled)`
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
    <div className="space-y-4">
      {/* Header & Aksi */}
      <div className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-whi-primary" />
              <span>Review dan Remidi Nilai</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activePeriod
                ? `TP ${activePeriod.academic_year} • Semester ${activePeriod.semester} • Mode: ${
                    calculationMode === 'WEIGHTED' ? 'Bobot Persentase' : 'Rata-Rata'
                  }${redThreshold !== null ? ` • Batas Merah < ${redThreshold}` : ''}`
                : 'Belum ada periode akademik aktif.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Saklar Tampilkan Ujian / Tampilkan Hasil */}
            <div
              className="inline-flex items-center rounded-xl border border-emerald-200 bg-emerald-50/70 p-0.5"
              role="group"
              aria-label="Mode tampilan nilai"
            >
              <button
                type="button"
                onClick={() => setViewMode('UJIAN')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === 'UJIAN'
                    ? 'bg-whi-dark text-white shadow-xs'
                    : 'text-slate-600 hover:text-whi-dark'
                }`}
              >
                Tampilkan Ujian
              </button>
              <button
                type="button"
                onClick={() => setViewMode('HASIL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === 'HASIL'
                    ? 'bg-whi-dark text-white shadow-xs'
                    : 'text-slate-600 hover:text-whi-dark'
                }`}
              >
                Tampilkan Hasil
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowPrefsModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
              title="Pengaturan Tampilan Peringkat & Kolom Beku"
            >
              <Settings className="w-4 h-4 text-slate-600" />
              <span>Setting</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!currentClass || activeSubjects.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#1b7e3c]/40 bg-white hover:bg-[#e8f4e8] text-[#0f4624] text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-[#1b7e3c]" />
              <span>Ekspor Excel</span>
            </button>

            {dirtyKeys.size > 0 && (
              <button
                type="button"
                onClick={handleResetDrafts}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset ({dirtyKeys.size})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveChanges}
              disabled={saving || dirtyKeys.size === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : dirtyKeys.size > 0
                    ? `Simpan Perubahan (${dirtyKeys.size})`
                    : 'Simpan Perubahan'}
              </span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-1">
          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kelas</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-whi-primary/30"
            >
              {visibleClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Cari Santri
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama atau NIS santri..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-whi-primary/30"
              />
            </div>
          </div>

          <div className="md:col-span-5">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
              <Filter className="w-3 h-3" />
              <span>Filter Tampilan</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setQuickFilter('ALL')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  quickFilter === 'ALL'
                    ? 'bg-whi-dark text-white border-whi-dark'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Semua ({summaryStats.totalStudents})
              </button>
              <button
                type="button"
                onClick={() => setQuickFilter('REMEDI')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  quickFilter === 'REMEDI'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100'
                }`}
              >
                Perlu Remidi ({summaryStats.remediCount})
              </button>
              <button
                type="button"
                onClick={() => setQuickFilter('INCOMPLETE')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  quickFilter === 'INCOMPLETE'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-amber-50/70 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                Belum Lengkap ({summaryStats.incompleteCount})
              </button>
            </div>
          </div>
        </div>

        {/* Feedback Banners */}
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {dirtyKeys.size > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-800 flex items-center justify-between gap-2">
            <span>
              Ada <strong>{dirtyKeys.size}</strong> sel mapel yang diubah dan belum disimpan. Nilai{' '}
              <strong>RATA</strong> sudah terhitung otomatis secara langsung.
            </span>
            <span className="text-[11px] font-medium text-amber-700 hidden sm:inline">
              Tips: Gunakan Panah Atas/Bawah atau Enter untuk pindah baris cepat
            </span>
          </div>
        )}
      </div>

      {/* Matriks Excel Review & Remidi */}
      <div className="bg-white rounded-2xl border border-emerald-100 shadow-xs overflow-hidden">
        {activeSubjects.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada mata pelajaran aktif untuk kelas ini.
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada santri yang sesuai dengan filter atau pencarian.
          </div>
        ) : (
          <div className="overflow-auto max-h-[72vh] relative">
            <table className="min-w-max w-full text-xs border-separate border-spacing-0">
              <thead className="sticky top-0 z-30">
                {/* Baris Header 1: Identitas + MATA PELAJARAN + RATA-RATA + RANK */}
                <tr className="bg-amber-300 text-slate-900 font-extrabold uppercase tracking-wide">
                  <th
                    rowSpan={viewMode === 'HASIL' ? 2 : 3}
                    className="md:sticky md:left-0 md:z-40 bg-amber-300 border-b border-r border-slate-300 px-2 py-2 text-center w-[44px] min-w-[44px]"
                  >
                    NO
                  </th>
                  <th
                    rowSpan={viewMode === 'HASIL' ? 2 : 3}
                    className="md:sticky md:left-[44px] md:z-40 bg-amber-300 border-b border-r border-slate-300 px-2 py-2 text-center w-[96px] min-w-[96px]"
                  >
                    NIS
                  </th>
                  <th
                    rowSpan={viewMode === 'HASIL' ? 2 : 3}
                    className={`sticky left-0 md:left-[140px] z-40 bg-amber-300 border-b border-r border-slate-300 px-3 py-2 text-left min-w-[150px] md:w-[200px] md:min-w-[200px] ${
                      prefs.freezeGenderCol
                        ? 'shadow-[2px_0_6px_-2px_rgba(0,0,0,0.15)] md:shadow-none'
                        : 'shadow-[2px_0_6px_-2px_rgba(0,0,0,0.15)]'
                    }`}
                  >
                    NAMA SANTRI
                  </th>
                  <th
                    rowSpan={viewMode === 'HASIL' ? 2 : 3}
                    className={`border-b border-r border-slate-300 px-2 py-2 text-center whitespace-nowrap bg-amber-300 w-[46px] min-w-[46px] ${
                      prefs.freezeGenderCol
                        ? 'md:sticky md:left-[340px] md:z-40 md:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.15)]'
                        : ''
                    }`}
                  >
                    L/P
                  </th>
                  <th
                    colSpan={
                      viewMode === 'HASIL'
                        ? activeSubjects.length
                        : activeSubjects.length * (activeComponents.length + 1)
                    }
                    className="border-b border-r border-slate-300 px-3 py-1.5 text-center tracking-[0.25em] bg-amber-200"
                  >
                    MATA PELAJARAN
                  </th>
                  <th
                    rowSpan={viewMode === 'HASIL' ? 2 : 3}
                    className="border-b border-r border-emerald-900 px-3 py-2 text-center bg-emerald-800 text-white whitespace-nowrap"
                  >
                    RATA-RATA
                  </th>
                  <th
                    rowSpan={viewMode === 'HASIL' ? 2 : 3}
                    className="border-b border-emerald-950 px-3 py-2 text-center bg-emerald-900 text-amber-200 whitespace-nowrap"
                  >
                    RANK
                  </th>
                </tr>

                {/* Baris Header 2: Nama Setiap Mapel */}
                <tr>
                  {activeSubjects.map((sub, sIdx) => (
                    <th
                      key={sub.id}
                      colSpan={viewMode === 'HASIL' ? 1 : activeComponents.length + 1}
                      className={`border-b border-r border-slate-300 px-2.5 py-1.5 text-center whitespace-nowrap ${
                        sIdx % 2 === 0
                          ? 'bg-emerald-50 text-whi-dark'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                      title={sub.kitab_name ? `${sub.subject_name} - ${sub.kitab_name}` : sub.subject_name}
                    >
                      <div className="font-bold flex items-center justify-center gap-1">
                        <span>{sub.subject_name}</span>
                        {lockedSubjectIds.has(sub.id) && (
                          <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                        )}
                      </div>
                      {sub.kitab_name && (
                        <div className="text-[10px] font-normal text-slate-500">
                          {sub.kitab_name}
                        </div>
                      )}
                    </th>
                  ))}
                </tr>

                {/* Baris Header 3: Jenis Ujian (MUS, KAT, ...) + RATA (hanya pada mode Tampilkan Ujian) */}
                {viewMode === 'UJIAN' && (
                  <tr>
                    {activeSubjects.map((sub, sIdx) => (
                      <React.Fragment key={`${sub.id}-comps`}>
                        {activeComponents.map((comp) => (
                          <th
                            key={`${sub.id}-${comp.code}`}
                            className={`border-b border-r border-slate-300 px-1.5 py-1 text-center text-[10px] font-bold whitespace-nowrap ${
                              sIdx % 2 === 0 ? 'bg-emerald-50 text-slate-700' : 'bg-slate-50 text-slate-700'
                            }`}
                            title={comp.label}
                          >
                            {shortCompLabel(comp.code, comp.label)}
                          </th>
                        ))}
                        <th
                          className={`border-b border-r border-slate-300 px-2 py-1 text-center text-[10px] font-extrabold whitespace-nowrap ${
                            sIdx % 2 === 0
                              ? 'bg-emerald-100 text-whi-dark'
                              : 'bg-slate-200 text-slate-900'
                          }`}
                        >
                          RATA
                        </th>
                      </React.Fragment>
                    ))}
                  </tr>
                )}
              </thead>

              <tbody onKeyDown={handleGridKeyDown}>
                {filteredRows.map((row, rowIdx) => {
                  const st = row.student;
                  const rankPreset =
                    prefs.enableRankColors && row.rank === 1
                      ? RANK_COLOR_PRESETS[prefs.rank1Color]
                      : prefs.enableRankColors && row.rank === 2
                        ? RANK_COLOR_PRESETS[prefs.rank2Color]
                        : prefs.enableRankColors && row.rank === 3
                          ? RANK_COLOR_PRESETS[prefs.rank3Color]
                          : null;
                  const hasRankColor = Boolean(rankPreset && rankPreset.rowBg);
                  const baseRowBg = hasRankColor
                    ? rankPreset!.rowBg
                    : rowIdx % 2 === 0
                      ? 'bg-white'
                      : 'bg-slate-50';
                  const hoverRowBg = hasRankColor ? rankPreset!.hoverBg : 'group-hover:bg-emerald-50';
                  const stickyRowBg = `${baseRowBg} ${hoverRowBg}`;
                  return (
                    <tr
                      key={st.id}
                      className={`group transition-colors ${baseRowBg} ${
                        hasRankColor ? '' : 'hover:bg-emerald-50'
                      }`}
                    >
                      <td
                        className={`md:sticky md:left-0 md:z-10 ${stickyRowBg} border-b border-r border-slate-200 px-2 py-1.5 text-center font-semibold text-slate-600 whitespace-nowrap w-[44px] min-w-[44px]`}
                      >
                        {rowIdx + 1}
                      </td>
                      <td
                        className={`md:sticky md:left-[44px] md:z-10 ${stickyRowBg} border-b border-r border-slate-200 px-2 py-1.5 font-mono text-slate-700 text-center whitespace-nowrap w-[96px] min-w-[96px]`}
                      >
                        {st.nis}
                      </td>
                      <td
                        className={`sticky left-0 md:left-[140px] z-20 ${stickyRowBg} border-b border-r border-slate-200 px-2.5 sm:px-3 py-1.5 font-semibold text-slate-900 min-w-[150px] md:w-[200px] md:min-w-[200px] ${
                          prefs.freezeGenderCol
                            ? 'shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)] md:shadow-none'
                            : 'shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="truncate max-w-[135px] sm:max-w-[178px]">{st.full_name}</span>
                          {row.isResidu && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-bold shrink-0">
                              RESIDU
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className={`${
                          prefs.freezeGenderCol
                            ? `md:sticky md:left-[340px] md:z-20 ${stickyRowBg} md:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)]`
                            : stickyRowBg
                        } border-b border-r border-slate-200 px-2 py-1.5 text-center whitespace-nowrap w-[46px] min-w-[46px]`}
                      >
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            st.gender === 'L'
                              ? 'bg-sky-50 text-sky-700 border border-sky-200/70'
                              : 'bg-pink-50 text-pink-700 border border-pink-200/70'
                          }`}
                        >
                          {st.gender}
                        </span>
                      </td>

                      {activeSubjects.map((sub, sIdx) => {
                        const cell = row.bySubject[sub.id];
                        const isDisabled = row.isResidu || cell?.isLocked;
                        const finalVal = cell?.finalScore ?? null;
                        const finalRed =
                          redThreshold !== null && finalVal !== null && finalVal < redThreshold;

                        return (
                          <React.Fragment key={`${st.id}-${sub.id}`}>
                            {viewMode === 'UJIAN' &&
                              activeComponents.map((comp) => {
                                const val = cell?.scores[comp.code] ?? null;
                                const isRed =
                                  redThreshold !== null && val !== null && val < redThreshold;
                                const colKey = `${sub.id}__${comp.code}`;
                                return (
                                  <td
                                    key={`${st.id}-${sub.id}-${comp.code}`}
                                    className={`border-b border-r border-slate-200 p-0.5 text-center ${
                                      cell?.isDirty
                                        ? 'bg-amber-200/80'
                                        : hasRankColor
                                          ? baseRowBg
                                          : isRed
                                            ? 'bg-rose-50'
                                            : sIdx % 2 === 0
                                              ? 'bg-white'
                                              : 'bg-slate-50'
                                    }`}
                                  >
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      step="0.5"
                                      disabled={isDisabled}
                                      data-remidi-row={rowIdx}
                                      data-remidi-col={colKey}
                                      value={val ?? ''}
                                      onChange={(e) =>
                                        handleCellChange(st.id, sub.id, comp.code, e.target.value)
                                      }
                                      onWheel={(e) => e.currentTarget.blur()}
                                      placeholder="-"
                                      className={`no-spinner w-12 text-center rounded px-1 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-whi-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                                        isRed
                                          ? 'text-rose-600 font-extrabold bg-transparent'
                                          : 'text-slate-900 font-medium bg-transparent'
                                      }`}
                                    />
                                  </td>
                                );
                              })}
                            <td
                              className={`border-b border-r border-slate-200 px-2.5 py-1.5 text-center font-extrabold whitespace-nowrap ${
                                hasRankColor
                                  ? `${baseRowBg} ${finalRed ? 'text-rose-700' : 'text-slate-900'}`
                                  : finalRed
                                    ? 'text-rose-600 bg-rose-50'
                                    : sIdx % 2 === 0
                                      ? 'text-whi-dark bg-emerald-50'
                                      : 'text-slate-900 bg-slate-100'
                              }`}
                            >
                              {finalVal !== null ? finalVal : '—'}
                            </td>
                          </React.Fragment>
                        );
                      })}

                      <td
                        className={`border-b border-r border-slate-200 px-3 py-1.5 text-center font-extrabold whitespace-nowrap ${
                          hasRankColor
                            ? `${baseRowBg} ${
                                redThreshold !== null &&
                                row.overallAverage !== null &&
                                row.overallAverage < redThreshold
                                  ? 'text-rose-700'
                                  : 'text-slate-900'
                              }`
                            : redThreshold !== null &&
                                row.overallAverage !== null &&
                                row.overallAverage < redThreshold
                              ? 'text-rose-600 bg-rose-50'
                              : 'text-emerald-900 bg-emerald-50'
                        }`}
                      >
                        {row.overallAverage !== null ? row.overallAverage : '—'}
                      </td>
                      <td
                        className={`border-b border-slate-200 px-3 py-1.5 text-center font-extrabold whitespace-nowrap ${
                          hasRankColor ? baseRowBg : 'bg-amber-50/70'
                        }`}
                      >
                        {row.rank !== null ? (
                          hasRankColor ? (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-extrabold ${rankPreset!.badge}`}
                            >
                              #{row.rank}
                            </span>
                          ) : (
                            <span className="text-whi-dark">#{row.rank}</span>
                          )
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Footer Rata-rata Kelas per Kolom */}
              <tfoot className="sticky bottom-0 z-30 bg-emerald-900 text-white font-bold text-xs">
                <tr>
                  <td
                    colSpan={4}
                    className="md:sticky md:left-0 md:z-40 bg-emerald-900 border-t border-r border-emerald-800 px-3 py-2 text-right uppercase tracking-wider whitespace-nowrap"
                  >
                    Rata-Rata Kelas
                  </td>
                  {activeSubjects.map((sub) => (
                    <React.Fragment key={`foot-${sub.id}`}>
                      {viewMode === 'UJIAN' &&
                        activeComponents.map((comp) => {
                          const avg = columnAverages.compAvg[sub.id]?.[comp.code];
                          return (
                            <td
                              key={`foot-${sub.id}-${comp.code}`}
                              className="border-t border-r border-emerald-800 px-1.5 py-2 text-center text-emerald-100"
                            >
                              {avg !== null && avg !== undefined ? avg : '—'}
                            </td>
                          );
                        })}
                      <td className="border-t border-r border-emerald-800 px-2 py-2 text-center bg-emerald-800 text-amber-200">
                        {columnAverages.subjAvg[sub.id] !== null &&
                        columnAverages.subjAvg[sub.id] !== undefined
                          ? columnAverages.subjAvg[sub.id]
                          : '—'}
                      </td>
                    </React.Fragment>
                  ))}
                  <td className="border-t border-r border-emerald-800 px-3 py-2 text-center bg-emerald-950 text-amber-300">
                    {columnAverages.overall !== null ? columnAverages.overall : '—'}
                  </td>
                  <td className="border-t border-emerald-800 px-3 py-2 text-center bg-emerald-950 text-emerald-200">
                    —
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modal Setting Tampilan Review & Remidi */}
      <EcoModal
        open={showPrefsModal}
        onClose={() => setShowPrefsModal(false)}
        title="Pengaturan Tampilan Review & Remidi"
        subtitle="Atur warna baris peringkat (Rank 1, 2, 3) dan kolom beku."
        icon={<Settings className="w-5 h-5 text-[#a6f94b] shrink-0" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-3.5 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#0f4624]">Aktifkan Warna Baris Peringkat</p>
                <p className="text-[11px] text-slate-600">
                  Sorot seluruh baris untuk Rank 1, 2, dan 3 agar mudah dikenali.
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.enableRankColors}
                onChange={(e) => updatePrefs({ enableRankColors: e.target.checked })}
                className="w-4 h-4 accent-[#1b7e3c]"
              />
            </label>

            {prefs.enableRankColors && (
              <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-[#d5e8d8]">
                {(
                  [
                    { field: 'rank1Color', label: 'Warna Peringkat 1 (Rank 1)' },
                    { field: 'rank2Color', label: 'Warna Peringkat 2 (Rank 2)' },
                    { field: 'rank3Color', label: 'Warna Peringkat 3 (Rank 3)' },
                  ] as const
                ).map(({ field, label }) => (
                  <div key={field} className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">{label}</span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-4 h-4 rounded-full border border-slate-300 ${
                          RANK_COLOR_PRESETS[prefs[field]].previewDot
                        }`}
                      />
                      <select
                        value={prefs[field]}
                        onChange={(e) =>
                          updatePrefs({ [field]: e.target.value as RankColorKey })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[#d5e8d8] bg-white text-xs font-semibold text-slate-800"
                      >
                        {(Object.keys(RANK_COLOR_PRESETS) as RankColorKey[]).map((k) => (
                          <option key={k} value={k}>
                            {RANK_COLOR_PRESETS[k].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#f6fbf6] border border-[#d5e8d8] p-3.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#0f4624]">Bekukan Kolom L/P (Desktop)</p>
                <p className="text-[11px] text-slate-600">
                  Kolom L/P ikut tetap terlihat bersama NO, NIS, dan Nama saat digeser ke kanan.
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.freezeGenderCol}
                onChange={(e) => updatePrefs({ freezeGenderCol: e.target.checked })}
                className="w-4 h-4 accent-[#1b7e3c]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => updatePrefs(DEFAULT_REVIEW_REMIDI_PREFS)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
            >
              Reset Default
            </button>
            <button
              type="button"
              onClick={() => setShowPrefsModal(false)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b4722] via-[#116430] to-[#1b7e3c] text-white text-xs font-semibold"
            >
              Selesai
            </button>
          </div>
        </div>
      </EcoModal>
    </div>
  );
};
