import { describe, it, expect } from 'vitest';
import type {
  AcademicPeriod,
  Student,
  StudentReportRecord,
  Subject,
  SubjectGrade,
} from '../../types';
import { evaluateStudentReportCompleteness } from '../reportValidationHelper';

const student: Student = {
  id: 'st-1',
  e_id: null,
  nis: '20250001',
  nik: null,
  kk_number: null,
  nisn: null,
  full_name: 'AHMAD FAUZI',
  gender: 'L',
  birth_place: null,
  birth_date: null,
  child_order: null,
  siblings_count: null,
  entry_date: null,
  asrama: null,
  previous_school: null,
  previous_school_npsn: null,
  previous_school_address: null,
  formal_education_level: null,
  formal_class: null,
  address_street: null,
  address_rt: null,
  address_rw: null,
  address_village: null,
  address_district: null,
  address_city: null,
  address_province: null,
  address_postal_code: null,
  father_name: null,
  father_nik: null,
  father_status: null,
  father_birth_place: null,
  father_birth_date: null,
  father_education: null,
  father_occupation: null,
  father_income: null,
  father_phone: null,
  mother_name: null,
  mother_nik: null,
  mother_status: null,
  mother_birth_place: null,
  mother_birth_date: null,
  mother_education: null,
  mother_occupation: null,
  mother_income: null,
  mother_phone: null,
  guardian_name: null,
  guardian_nik: null,
  guardian_birth_place: null,
  guardian_birth_date: null,
  guardian_education: null,
  guardian_occupation: null,
  guardian_income: null,
  guardian_phone: null,
  guardian_wa: null,
  email: null,
  class_id: 'cls-1',
  active_status: 'AKTIF',
  validation_status: 'RESIDU',
  document_verified: false,
  created_at: '',
  updated_at: '',
};

const subjects: Subject[] = [
  {
    id: 'sub-1',
    class_id: 'cls-1',
    subject_name: 'Akhlak',
    kitab_name: 'Alala',
    teacher_name: 'UST. MANSUR',
    sort_order: 1,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
];

const grades: SubjectGrade[] = [
  {
    id: 'g-1',
    period_id: 'p-1',
    class_id: 'cls-1',
    student_id: 'st-1',
    subject_id: 'sub-1',
    component_scores: { MUSYAFAHAH: 90, KITABAH: 90 },
    final_score: 90,
    predicate: 'A',
    description: 'Mumtaz',
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
];

const baseRecord: StudentReportRecord = {
  id: 'rec-1',
  period_id: 'p-1',
  class_id: 'cls-1',
  student_id: 'st-1',
  target_kitab_status: 'LENGKAP',
  target_kitab_note: null,
  target_hafalan_progress: 'Baik',
  target_hafalan_note: null,
  target_security_has_violation: false,
  target_security_resolved: true,
  target_security_note: null,
  target_attendance_sakit: 0,
  target_attendance_izin: 0,
  target_attendance_alpa: 0,
  target_discipline_note: null,
  homeroom_note: 'Pertahankan prestasi belajar.',
  promotion_decision: null,
  is_validated: false,
  release_status_code: 'TERBIT',
  wa_sent_at: null,
  created_at: '',
  updated_at: '',
};

describe('reportValidationHelper — Kelayakan Rapor', () => {
  it('menyatakan lengkap di Semester 1 tanpa promotion_decision', () => {
    const smt1: AcademicPeriod = {
      id: 'p-1',
      academic_year: '2025/2026',
      semester: '1',
      exam_title_label: 'PAS GANJIL',
      is_active: true,
      created_at: '',
      updated_at: '',
    };

    const res = evaluateStudentReportCompleteness(student, subjects, grades, [baseRecord], smt1);
    expect(res.isComplete).toBe(true);
    expect(res.missingReasons).toEqual([]);
  });

  it('mewajibkan promotion_decision pada Semester 2', () => {
    const smt2: AcademicPeriod = {
      id: 'p-2',
      academic_year: '2025/2026',
      semester: '2',
      exam_title_label: 'PAS GENAP',
      is_active: true,
      created_at: '',
      updated_at: '',
    };

    const incomplete = evaluateStudentReportCompleteness(
      student,
      subjects,
      grades,
      [baseRecord],
      smt2
    );
    expect(incomplete.isComplete).toBe(false);
    expect(incomplete.missingReasons[0]).toMatch(/Keputusan/);

    const complete = evaluateStudentReportCompleteness(
      student,
      subjects,
      grades,
      [{ ...baseRecord, promotion_decision: 'NAIK KE KELAS 2' }],
      smt2
    );
    expect(complete.isComplete).toBe(true);
  });
});
