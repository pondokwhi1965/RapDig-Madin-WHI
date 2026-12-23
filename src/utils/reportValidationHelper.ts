import { DEFAULT_EXAM_COMPONENTS } from '../constants';
import type {
  AcademicPeriod,
  ExamComponentConfig,
  Student,
  StudentReportRecord,
  Subject,
  SubjectGrade,
  TargetAspectConfig,
} from '../types';
import { formatSubjectDisplayName, hasFilledSubjectGrade } from './gradeCalculator';

export interface StudentCompletenessResult {
  student: Student;
  record: StudentReportRecord | null;
  totalActiveSubjects: number;
  filledSubjectsCount: number;
  missingSubjects: string[];
  hasTargetAspects: boolean;
  hasHomeroomNote: boolean;
  needsPromotionDecision: boolean;
  hasPromotionDecision: boolean;
  isComplete: boolean;
  isValidated: boolean;
  missingReasons: string[];
}

export function evaluateStudentReportCompleteness(
  student: Student,
  classSubjects: Subject[],
  periodGrades: SubjectGrade[],
  periodRecords: StudentReportRecord[],
  activePeriod: AcademicPeriod | null,
  options?: {
    activeComponents?: ExamComponentConfig[];
    targetAspectsConfig?: TargetAspectConfig[];
  }
): StudentCompletenessResult {
  const activeSubjects = classSubjects.filter((s) => s.is_active);
  const activeComps =
    options?.activeComponents && options.activeComponents.length > 0
      ? options.activeComponents
      : DEFAULT_EXAM_COMPONENTS.filter((c) => c.active);

  const gradeMap = new Map<string, SubjectGrade>();
  for (const g of periodGrades) {
    if (g.student_id === student.id) {
      gradeMap.set(g.subject_id, g);
    }
  }

  const missingSubjects: string[] = [];
  let filledSubjectsCount = 0;
  for (const sub of activeSubjects) {
    const g = gradeMap.get(sub.id);
    const isFullyFilled =
      Boolean(g) &&
      (activeComps.length > 0
        ? activeComps.every((comp) => {
            const raw =
              g!.component_scores?.[comp.code] ??
              (comp.code === 'KATABAH' ? g!.component_scores?.['KITABAH'] : undefined);
            return typeof raw === 'number' && !Number.isNaN(raw);
          })
        : hasFilledSubjectGrade(g!));
    if (isFullyFilled) {
      filledSubjectsCount += 1;
    } else {
      missingSubjects.push(formatSubjectDisplayName(sub));
    }
  }

  const record = periodRecords.find((r) => r.student_id === student.id) ?? null;
  const visibleAspects = options?.targetAspectsConfig?.filter((a) => a.visible) ?? null;
  const hasAnyTargetData = (rec: StudentReportRecord | null): boolean => {
    if (!rec) return false;
    if (!visibleAspects || visibleAspects.length === 0) {
      return Boolean(
        rec.target_kitab_status ||
          rec.target_tashih_score?.trim() ||
          rec.target_tashih_note?.trim() ||
          rec.target_hafalan_score?.trim() ||
          rec.target_hafalan_progress?.trim() ||
          rec.target_security_has_violation ||
          rec.target_security_note?.trim() ||
          rec.target_discipline_note?.trim() ||
          (rec.target_attendance_sakit ?? 0) > 0 ||
          (rec.target_attendance_izin ?? 0) > 0 ||
          (rec.target_attendance_alpa ?? 0) > 0 ||
          Object.values(rec.custom_target_values ?? {}).some((v) => String(v ?? '').trim() !== '')
      );
    }
    return visibleAspects.some((asp) => {
      switch (asp.key) {
        case 'kitab':
          return Boolean(rec.target_kitab_status);
        case 'tashihul_qur_an':
          return Boolean(rec.target_tashih_score?.trim() || rec.target_tashih_note?.trim());
        case 'hafalan':
          return Boolean(
            rec.target_hafalan_score?.trim() ||
              rec.target_hafalan_progress?.trim() ||
              rec.target_hafalan_note?.trim()
          );
        case 'keamanan':
          return Boolean(rec.target_security_has_violation || rec.target_security_note?.trim());
        case 'kehadiran':
          return (
            (rec.target_attendance_sakit ?? 0) > 0 ||
            (rec.target_attendance_izin ?? 0) > 0 ||
            (rec.target_attendance_alpa ?? 0) > 0 ||
            Boolean(rec.target_discipline_note?.trim()) ||
            rec.target_attendance_sakit === 0
          );
        default:
          return Boolean(String(rec.custom_target_values?.[asp.key] ?? '').trim());
      }
    });
  };
  const hasTargetAspects = hasAnyTargetData(record);
  const hasHomeroomNote = Boolean(record?.homeroom_note?.trim());
  const needsPromotionDecision = activePeriod?.semester === '2';
  const hasPromotionDecision = !needsPromotionDecision || Boolean(record?.promotion_decision?.trim());

  const missingReasons: string[] = [];
  if (activeSubjects.length === 0) {
    missingReasons.push('Belum ada mapel aktif di kelas ini');
  } else if (missingSubjects.length > 0) {
    missingReasons.push(`${missingSubjects.length} nilai mapel belum diisi`);
  }
  if (!hasTargetAspects) {
    missingReasons.push('Aspek Nilai Target belum diisi');
  }
  if (!hasHomeroomNote) {
    missingReasons.push('Catatan kosong');
  }
  if (needsPromotionDecision && !hasPromotionDecision) {
    missingReasons.push('Keputusan Kenaikan/Kelulusan (Smt 2) belum diisi');
  }

  const isComplete =
    activeSubjects.length > 0 &&
    missingSubjects.length === 0 &&
    hasTargetAspects &&
    hasHomeroomNote &&
    hasPromotionDecision;

  return {
    student,
    record,
    totalActiveSubjects: activeSubjects.length,
    filledSubjectsCount,
    missingSubjects,
    hasTargetAspects,
    hasHomeroomNote,
    needsPromotionDecision,
    hasPromotionDecision,
    isComplete,
    isValidated: Boolean(record?.is_validated),
    missingReasons,
  };
}
