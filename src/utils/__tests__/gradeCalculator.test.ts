import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { DEFAULT_EXAM_COMPONENTS, DEFAULT_PREDICATE_RULES } from '../../constants';
import type { ExamSettings, Student, Subject } from '../../types';
import {
  calculateFinalScore,
  computeClassLedger,
  hasFilledSubjectGrade,
  resolvePredicate,
} from '../gradeCalculator';
import { buildGradeExportMatrix, parseClassGradesImportBuffer } from '../excelHelper';

const EXTRA_STUDENT_FIELDS = {
  asrama: null,
  previous_school_npsn: null,
  previous_school_address: null,
  formal_education_level: null,
  formal_class: null,
  father_nik: null,
  father_status: null,
  father_birth_place: null,
  father_birth_date: null,
  father_education: null,
  father_occupation: null,
  father_income: null,
  father_phone: null,
  mother_nik: null,
  mother_status: null,
  mother_birth_place: null,
  mother_birth_date: null,
  mother_education: null,
  mother_occupation: null,
  mother_income: null,
  mother_phone: null,
  guardian_nik: null,
  guardian_birth_place: null,
  guardian_birth_date: null,
  guardian_education: null,
  guardian_occupation: null,
  guardian_income: null,
  guardian_phone: null,
  email: null,
};

const mockStudents: Student[] = [
  {
    ...EXTRA_STUDENT_FIELDS,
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
    previous_school: null,
    address_street: null,
    address_rt: null,
    address_rw: null,
    address_village: null,
    address_district: null,
    address_city: null,
    address_province: null,
    address_postal_code: null,
    father_name: null,
    mother_name: null,
    guardian_name: null,
    guardian_wa: null,
    class_id: 'cls-1',
    active_status: 'AKTIF',
    validation_status: 'RESIDU',
    document_verified: false,
    created_at: '',
    updated_at: '',
  },
  {
    ...EXTRA_STUDENT_FIELDS,
    id: 'st-2',
    e_id: null,
    nis: '20250002',
    nik: null,
    kk_number: null,
    nisn: null,
    full_name: 'SITI AMINAH',
    gender: 'P',
    birth_place: null,
    birth_date: null,
    child_order: null,
    siblings_count: null,
    entry_date: null,
    previous_school: null,
    address_street: null,
    address_rt: null,
    address_rw: null,
    address_village: null,
    address_district: null,
    address_city: null,
    address_province: null,
    address_postal_code: null,
    father_name: null,
    mother_name: null,
    guardian_name: null,
    guardian_wa: null,
    class_id: 'cls-1',
    active_status: 'AKTIF',
    validation_status: 'RESIDU',
    document_verified: false,
    created_at: '',
    updated_at: '',
  },
];

const mockSubjects: Subject[] = [
  {
    id: 'sub-akhlak',
    class_id: 'cls-1',
    subject_name: 'Akhlak',
    kitab_name: 'Alala',
    teacher_name: null,
    sort_order: 1,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'sub-fiqih',
    class_id: 'cls-1',
    subject_name: 'Fiqih',
    kitab_name: 'Safinatun Najah',
    teacher_name: null,
    sort_order: 2,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
];

describe('gradeCalculator & Multi-Mapel Excel Helper', () => {
  it('menghitung nilai akhir mode AVERAGE dan WEIGHTED serta predikat', () => {
    const avg = calculateFinalScore(
      { MUSYAFAHAH: 90, KATABAH: 80 },
      DEFAULT_EXAM_COMPONENTS,
      'AVERAGE'
    );
    expect(avg).toBe(85);
    expect(resolvePredicate(avg, DEFAULT_PREDICATE_RULES).predicate).toBe('B');

    const weightedComponents = [
      { code: 'MUSYAFAHAH', label: 'Musyafahah', weight: 60, active: true, sort_order: 1 },
      { code: 'KATABAH', label: 'Katabah', weight: 40, active: true, sort_order: 2 },
    ];
    const weighted = calculateFinalScore(
      { MUSYAFAHAH: 95, KATABAH: 85 },
      weightedComponents,
      'WEIGHTED'
    );
    expect(weighted).toBe(91);
    expect(resolvePredicate(weighted, DEFAULT_PREDICATE_RULES).predicate).toBe('A');
  });

  it('menghitung leger kelas dan peringkat (standard competition ranking)', () => {
    const ledger = computeClassLedger(mockStudents, mockSubjects, [
      {
        id: 'g1',
        period_id: 'p1',
        class_id: 'cls-1',
        student_id: 'st-1',
        subject_id: 'sub-akhlak',
        component_scores: {},
        final_score: 90,
        predicate: 'A',
        description: 'Mumtaz',
        updated_by: null,
        created_at: '',
        updated_at: '',
      },
      {
        id: 'g2',
        period_id: 'p1',
        class_id: 'cls-1',
        student_id: 'st-2',
        subject_id: 'sub-akhlak',
        component_scores: {},
        final_score: 90,
        predicate: 'A',
        description: 'Mumtaz',
        updated_by: null,
        created_at: '',
        updated_at: '',
      },
    ]);

    expect(ledger.length).toBe(2);
    expect(ledger[0].rank).toBe(1);
    expect(ledger[1].rank).toBe(1);
    expect(ledger[0].total_score).toBe(90);
    expect(ledger[0].average_score).toBe(45);
  });

  it('mendukung ekspor & impor ulang nilai multi-mapel sekaligus', () => {
    const activeComps = DEFAULT_EXAM_COMPONENTS.filter((c) => c.active);
    const { headers, rows } = buildGradeExportMatrix(mockStudents, mockSubjects, activeComps, []);

    // Isi nilai di baris 1 dan 2 (2 mapel x 2 komponen = 4 kolom nilai)
    rows[0][3] = 92;
    rows[0][4] = 88;
    rows[0][5] = 80;
    rows[0][6] = 90;

    rows[1][3] = 150; // di luar rentang 0-100 -> harus ditolak

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Input Nilai');
    const arrayOut = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const examSettings: ExamSettings = {
      id: 'ex-1',
      period_id: 'p1',
      calculation_mode: 'AVERAGE',
      components: DEFAULT_EXAM_COMPONENTS,
      predicate_rules: DEFAULT_PREDICATE_RULES,
      created_at: '',
      updated_at: '',
    };

    const parsed = parseClassGradesImportBuffer(
      arrayOut,
      mockStudents,
      mockSubjects,
      [],
      examSettings
    );

    expect(parsed.matchedColumnsCount).toBe(4);
    expect(parsed.rows[0].validToImport).toBe(true);
    expect(parsed.rows[0].updatedSubjectsCount).toBe(2);
    expect(parsed.rows[0].gradePayloads[0].final_score).toBe(90);
    expect(parsed.rows[0].gradePayloads[0].predicate).toBe('A');
    expect(parsed.rows[1].validToImport).toBe(false);
    expect(parsed.rows[1].errors[0]).toMatch(/0–100/);
  });

  it('tidak mengubah nilai kosong (null) menjadi 0 saat hiddenCalculation ZERO, dan menganggap sisa final_score 0 tanpa komponen sebagai kosong', () => {
    const emptyResult = calculateFinalScore(
      { MUSYAFAHAH: null, KATABAH: null },
      DEFAULT_EXAM_COMPONENTS,
      'AVERAGE',
      {
        hiddenComponents: { MUSYAFAHAH: true },
        hiddenCalculation: 'ZERO',
      }
    );
    expect(emptyResult).toBeNull();

    const filledHiddenResult = calculateFinalScore(
      { MUSYAFAHAH: 80, KATABAH: 90 },
      DEFAULT_EXAM_COMPONENTS,
      'AVERAGE',
      {
        hiddenComponents: { MUSYAFAHAH: true },
        hiddenCalculation: 'ZERO',
      }
    );
    expect(filledHiddenResult).toBe(45);

    expect(
      hasFilledSubjectGrade({
        component_scores: { MUSYAFAHAH: null, KATABAH: null },
        final_score: 0,
      })
    ).toBe(false);

    expect(
      hasFilledSubjectGrade({
        component_scores: { MUSYAFAHAH: 0, KATABAH: null },
        final_score: 0,
      })
    ).toBe(true);
  });
});
