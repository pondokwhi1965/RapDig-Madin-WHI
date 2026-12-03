import type {
  AcademicPeriod,
  Student,
  StudentReportRecord,
  Subject,
  SubjectGrade,
} from '../types';
import { formatSubjectDisplayName } from './gradeCalculator';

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
  activePeriod: AcademicPeriod | null
): StudentCompletenessResult {
  const activeSubjects = classSubjects.filter((s) => s.is_active);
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
    if (g && typeof g.final_score === 'number') {
      filledSubjectsCount += 1;
    } else {
      missingSubjects.push(formatSubjectDisplayName(sub));
    }
  }

  const record = periodRecords.find((r) => r.student_id === student.id) ?? null;
  const hasTargetAspects = Boolean(record && record.target_kitab_status);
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
    missingReasons.push('Catatan Wali Kelas kosong');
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
