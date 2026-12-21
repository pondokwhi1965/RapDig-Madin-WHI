import type {
  CalculationMode,
  ExamComponentConfig,
  ExamSettings,
  PredicateRule,
  Student,
  StudentReportRecord,
  Subject,
  SubjectDisplayMode,
  SubjectGrade,
} from '../types';

export function formatSubjectDisplayName(
  subject: Subject,
  displayMode: SubjectDisplayMode = 'BOTH'
): string {
  if (displayMode === 'SUBJECT_ONLY') {
    return subject.subject_name;
  }
  if (displayMode === 'KITAB_ONLY') {
    return subject.kitab_name?.trim() || subject.subject_name;
  }
  return subject.kitab_name
    ? `${subject.subject_name} - ${subject.kitab_name}`
    : subject.subject_name;
}

export function hasFilledSubjectGrade(
  grade: Pick<SubjectGrade, 'component_scores' | 'final_score'>
): boolean {
  return Object.values(grade.component_scores ?? {}).some(
    (v) => typeof v === 'number' && !Number.isNaN(v)
  );
}

export interface CalculateFinalScoreOptions {
  hiddenComponents?: Record<string, boolean>;
  hiddenCalculation?: 'INCLUDE' | 'EXCLUDE' | 'ZERO';
}

export function calculateFinalScore(
  componentScores: Record<string, number | null>,
  components: ExamComponentConfig[],
  mode: CalculationMode,
  options?: CalculateFinalScoreOptions
): number | null {
  const activeComponents = components.filter((c) => c.active);
  if (activeComponents.length === 0) return null;

  const hiddenMap = options?.hiddenComponents;
  const hiddenMode = options?.hiddenCalculation ?? 'INCLUDE';

  const targetComponents =
    hiddenMode === 'EXCLUDE' && hiddenMap
      ? activeComponents.filter((c) => !hiddenMap[c.code])
      : activeComponents;

  if (targetComponents.length === 0) return null;

  const validPairs = targetComponents
    .map((c) => {
      const isHidden = Boolean(hiddenMap?.[c.code]);
      const rawScore =
        componentScores[c.code] ??
        (c.code === 'KATABAH' ? componentScores['KITABAH'] : undefined);
      const hasRawScore =
        typeof rawScore === 'number' &&
        !Number.isNaN(rawScore) &&
        rawScore >= 0 &&
        rawScore <= 100;
      const score = isHidden && hiddenMode === 'ZERO' && hasRawScore ? 0 : rawScore;
      return {
        config: c,
        score,
      };
    })
    .filter(
      (item): item is { config: ExamComponentConfig; score: number } =>
        typeof item.score === 'number' &&
        !Number.isNaN(item.score) &&
        item.score >= 0 &&
        item.score <= 100
    );

  if (validPairs.length === 0) return null;

  if (mode === 'AVERAGE') {
    const sum = validPairs.reduce((acc, item) => acc + item.score, 0);
    return Math.round((sum / targetComponents.length) * 100) / 100;
  }

  const totalWeight =
    hiddenMode === 'EXCLUDE'
      ? targetComponents.reduce((acc, c) => acc + c.weight, 0)
      : 100;
  const divisor = totalWeight > 0 ? totalWeight : 100;
  const weighted = validPairs.reduce(
    (acc, item) => acc + item.score * (item.config.weight / divisor),
    0
  );
  return Math.round(weighted * 100) / 100;
}

export function resolvePredicate(
  score: number | null,
  rules: PredicateRule[]
): { predicate: string | null; description: string | null } {
  if (score === null) return { predicate: null, description: null };
  // Cocokkan nilai yang dibulatkan atau rentang min <= score <= max
  // Jika ada skor desimal di antara batas (misal 89.5), cek apakah masuk rentang terdekat atau floor/round
  const sorted = [...rules].sort((a, b) => b.min - a.min);
  const exact = sorted.find((r) => score >= r.min && score <= r.max);
  if (exact) return { predicate: exact.grade, description: exact.desc };

  const rounded = Math.round(score);
  const byRounded = sorted.find((r) => rounded >= r.min && rounded <= r.max);
  if (byRounded) return { predicate: byRounded.grade, description: byRounded.desc };

  return { predicate: null, description: null };
}

export interface ClassLedgerRow {
  student: Student;
  scoresBySubjectId: Record<string, number | null>;
  total_score: number;
  average_score: number;
  filled_count: number;
  rank: number;
}

/**
 * Kalkulasi Leger Kelas (Blueprint §5.2.4):
 * - Hitung total_score dan average_score per santri AKTIF
 * - Urutkan menurun berdasarkan total_score untuk standard competition ranking (1, 2, 2, 4)
 */
export function computeClassLedger(
  activeStudents: Student[],
  classSubjects: Subject[],
  grades: SubjectGrade[]
): ClassLedgerRow[] {
  const activeSubjectIds = classSubjects.filter((s) => s.is_active).map((s) => s.id);
  const gradeMap = new Map<string, SubjectGrade>();
  for (const g of grades) {
    gradeMap.set(`${g.student_id}::${g.subject_id}`, g);
  }

  const rows: ClassLedgerRow[] = activeStudents.map((student) => {
    const scoresBySubjectId: Record<string, number | null> = {};
    let total = 0;
    let filled = 0;

    for (const subId of activeSubjectIds) {
      const g = gradeMap.get(`${student.id}::${subId}`);
      const val = g?.final_score ?? null;
      scoresBySubjectId[subId] = val;
      if (typeof val === 'number') {
        total += val;
        filled += 1;
      }
    }

    const totalRounded = Math.round(total * 100) / 100;
    const avg =
      activeSubjectIds.length > 0
        ? Math.round((total / activeSubjectIds.length) * 100) / 100
        : 0;

    return {
      student,
      scoresBySubjectId,
      total_score: totalRounded,
      average_score: avg,
      filled_count: filled,
      rank: 0,
    };
  });

  rows.sort((a, b) => {
    if (b.total_score !== a.total_score) return b.total_score - a.total_score;
    return a.student.full_name.localeCompare(b.student.full_name);
  });

  let currentRank = 0;
  let lastTotal: number | null = null;
  for (let i = 0; i < rows.length; i++) {
    if (lastTotal === null || rows[i].total_score !== lastTotal) {
      currentRank = i + 1;
      lastTotal = rows[i].total_score;
    }
    rows[i].rank = currentRank;
  }

  return rows;
}

/**
 * Sinkronkan daftar SubjectGrade dengan aturan Pengaturan Ujian & Status Pengambilan Kartu:
 * - Nilai yang seluruh komponennya kosong (-) dinormalkan menjadi final_score: null.
 * - Komponen yang diblokir karena belum ambil kartu ikut dihitung sesuai mode hidden_score_calculation.
 */
export function syncGradesWithExamRules(
  grades: SubjectGrade[],
  examSettings: ExamSettings | null | undefined,
  reportRecords: Pick<StudentReportRecord, 'period_id' | 'student_id' | 'exam_card_taken'>[]
): SubjectGrade[] {
  const examCardTakenMap = new Map<string, boolean>();
  for (const rec of reportRecords) {
    if (rec.exam_card_taken === true) {
      examCardTakenMap.set(`${rec.period_id}::${rec.student_id}`, true);
    }
  }

  if (!examSettings) {
    return grades.map((g) => (hasFilledSubjectGrade(g) ? g : { ...g, final_score: null }));
  }

  const activeComps = examSettings.components.filter((c) => c.active);
  const uncollectedHidden = examSettings.uncollected_card_hidden_components ?? [];
  const hideAll = uncollectedHidden.includes('ALL');
  const hiddenCalc = examSettings.hidden_score_calculation ?? 'INCLUDE';

  return grades.map((g) => {
    if (!hasFilledSubjectGrade(g)) {
      return { ...g, final_score: null, predicate: null, description: null };
    }
    const hiddenMap: Record<string, boolean> = { ...(g.hidden_components ?? {}) };
    const cardTaken = examCardTakenMap.get(`${g.period_id}::${g.student_id}`) === true;
    if (!cardTaken && uncollectedHidden.length > 0) {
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
    const { predicate, description } = resolvePredicate(
      liveFinal,
      examSettings.predicate_rules ?? []
    );
    return {
      ...g,
      final_score: liveFinal,
      predicate,
      description,
    };
  });
}
