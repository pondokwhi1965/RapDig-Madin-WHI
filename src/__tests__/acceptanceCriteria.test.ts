import { describe, it, expect, beforeEach } from 'vitest';
import * as XLSX from 'xlsx';
import { LocalRepository } from '../repositories/LocalRepository';
import { DEFAULT_EXAM_COMPONENTS, DEFAULT_PREDICATE_RULES } from '../constants';
import { hashPassword } from '../utils/crypto';
import { validateAndNormalizeStudent } from '../utils/validators';
import {
  calculateFinalScore,
  computeClassLedger,
  resolvePredicate,
} from '../utils/gradeCalculator';
import {
  buildGradeExportMatrix,
  parseClassGradesImportBuffer,
} from '../utils/excelHelper';
import { evaluateStudentReportCompleteness } from '../utils/reportValidationHelper';
import {
  buildReportDeepLink,
  buildReportWhatsappMessage,
  buildWhatsappUrl,
} from '../utils/whatsappHelper';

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

describe('Verifikasi Acceptance Criteria PRD §8 — Rapdig MyWHI', () => {
  let repo: LocalRepository;

  beforeEach(async () => {
    localStorage.clear();
    repo = new LocalRepository();
    await repo.ensureSeeded();
    await repo.batchUpsert(
      'classes',
      [
        {
          id: 'cls-1-tsanawiyah-pi',
          name: '1 TSANAWIYAH (PI)',
          level_group: 'TSANAWIYAH',
          grade_number: 1,
          gender_category: 'PUTRI',
          is_final_grade: false,
          sort_order: 4,
          is_active: true,
        },
        {
          id: 'cls-2-tsanawiyah-pi',
          name: '2 TSANAWIYAH (PI)',
          level_group: 'TSANAWIYAH',
          grade_number: 2,
          gender_category: 'PUTRI',
          is_final_grade: false,
          sort_order: 5,
          is_active: true,
        },
      ],
      (a, b) => a.id === b.id
    );
  });

  it('AC 4 & AC 6: RBAC Admin Kelas terbatas pada kelas binaan & No. WA opsional sementara', async () => {
    const passHash = await hashPassword('kelas123');
    const adminKelas1 = await repo.create('users', {
      username: 'admin_1mts',
      password_hash: passHash,
      full_name: 'ADMIN KELAS 1',
      role: 'ADMIN_CLASS',
      assigned_class_ids: ['cls-1-tsanawiyah-pi'],
      is_active: true,
    });

    // Simpan santri tanpa No. WA (opsional sementara) -> valid disimpan sebagai RESIDU
    const valNoWa = validateAndNormalizeStudent({
      nis: '20250010',
      full_name: 'fatimah az zahra',
      class_id: 'cls-1-tsanawiyah-pi',
      guardian_wa: '',
    });
    expect(valNoWa.isValidToSave).toBe(true);
    expect(valNoWa.normalized.full_name).toBe('FATIMAH AZ ZAHRA');
    expect(valNoWa.normalized.guardian_wa).toBeNull();

    const s1 = await repo.create('students', {
      ...EXTRA_STUDENT_FIELDS,
      e_id: null,
      nis: valNoWa.normalized.nis!,
      nik: null,
      kk_number: null,
      nisn: null,
      full_name: valNoWa.normalized.full_name!,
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
      class_id: 'cls-1-tsanawiyah-pi',
      active_status: 'AKTIF',
      validation_status: valNoWa.validationStatus,
      document_verified: false,
    });

    // Santri dengan No. WA valid di kelas berbeda
    const valWithWa = validateAndNormalizeStudent({
      nis: '20250020',
      full_name: 'aisyah',
      class_id: 'cls-2-tsanawiyah-pi',
      guardian_wa: '081234567890',
    });
    expect(valWithWa.normalized.guardian_wa).toBe('6281234567890');

    await repo.create('students', {
      ...EXTRA_STUDENT_FIELDS,
      e_id: null,
      nis: valWithWa.normalized.nis!,
      nik: null,
      kk_number: null,
      nisn: null,
      full_name: valWithWa.normalized.full_name!,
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
      guardian_wa: valWithWa.normalized.guardian_wa ?? null,
      class_id: 'cls-2-tsanawiyah-pi',
      active_status: 'AKTIF',
      validation_status: valWithWa.validationStatus,
      document_verified: false,
    });

    // Admin Kelas hanya melihat kelas 1 Tsanawiyah (PI)
    repo.setActor(adminKelas1);
    const visibleClasses = await repo.list('classes');
    expect(visibleClasses.map((c) => c.id)).toEqual(['cls-1-tsanawiyah-pi']);
    const visibleStudents = await repo.list('students');
    expect(visibleStudents.some((s) => s.id === s1.id)).toBe(true);
    expect(visibleStudents.every((s) => s.class_id === 'cls-1-tsanawiyah-pi')).toBe(true);
    expect(visibleStudents.some((s) => s.class_id === 'cls-2-tsanawiyah-pi')).toBe(false);
    await expect(
      repo.list('students', { class_id: 'cls-2-tsanawiyah-pi' })
    ).rejects.toThrow(/Akses ditolak/);
  });

  it('AC 5, 7, 8, 9, 10: Ujian bobot/rata-rata, Impor multi-mapel, Target, Smt 2 & QR Signer', async () => {
    const smt1 = await repo.create('academic_periods', {
      academic_year: '2026/2027',
      semester: '1',
      exam_title_label: 'Imtihan Nisfu Sanah',
      is_active: true,
    });
    const exam = await repo.create('exam_settings', {
      period_id: smt1.id,
      calculation_mode: 'AVERAGE',
      components: DEFAULT_EXAM_COMPONENTS,
      predicate_rules: DEFAULT_PREDICATE_RULES,
      show_components_in_transcript: true,
    });

    // Tambah mapel & santri di kelas 1 TSANAWIYAH (PI)
    const sub1 = await repo.create('subjects', {
      class_id: 'cls-1-tsanawiyah-pi',
      subject_name: 'Akhlak',
      kitab_name: 'Alala',
      teacher_name: 'UST. AHMAD',
      sort_order: 1,
      is_active: true,
    });
    const sub2 = await repo.create('subjects', {
      class_id: 'cls-1-tsanawiyah-pi',
      subject_name: 'Fiqih',
      kitab_name: 'Safinatun Najah',
      teacher_name: null,
      sort_order: 2,
      is_active: true,
    });

    const st = await repo.create('students', {
      ...EXTRA_STUDENT_FIELDS,
      e_id: null,
      nis: '20250099',
      nik: '3508123456780001',
      kk_number: '3508123456780002',
      nisn: null,
      full_name: 'ZAHRA KAMILA',
      gender: 'P',
      birth_place: 'LUMAJANG',
      birth_date: '2011-01-01',
      child_order: 1,
      siblings_count: 1,
      entry_date: '2025-07-15',
      previous_school: null,
      address_street: null,
      address_rt: null,
      address_rw: null,
      address_village: null,
      address_district: null,
      address_city: null,
      address_province: null,
      address_postal_code: null,
      father_name: 'AHMAD',
      mother_name: 'AMINAH',
      guardian_name: null,
      guardian_wa: '6281234567890',
      class_id: 'cls-1-tsanawiyah-pi',
      active_status: 'AKTIF',
      validation_status: 'VALID',
      document_verified: true,
    });

    // AC 7: Mode bobot dengan komponen aktif UH1 (20%), MUSYAFAHAH (40%), KATABAH (40%)
    const weightedComps = exam.components.map((c) => {
      if (c.code === 'UH1') return { ...c, active: true, weight: 20 };
      if (c.code === 'MUSYAFAHAH') return { ...c, active: true, weight: 40 };
      if (c.code === 'KATABAH') return { ...c, active: true, weight: 40 };
      return { ...c, active: false, weight: 0 };
    });
    const updatedExam = await repo.update('exam_settings', exam.id, {
      calculation_mode: 'WEIGHTED',
      components: weightedComps,
    });

    const weightedScore = calculateFinalScore(
      { UH1: 80, MUSYAFAHAH: 90, KATABAH: 95 },
      updatedExam.components,
      updatedExam.calculation_mode
    );
    expect(weightedScore).toBe(90);
    expect(resolvePredicate(weightedScore, updatedExam.predicate_rules).predicate).toBe('A');

    // AC 8: Ekspor & Impor multi-mapel (2 mapel sekaligus)
    const activeComps = updatedExam.components.filter((c) => c.active);
    const { headers, rows } = buildGradeExportMatrix([st], [sub1, sub2], activeComps, []);
    // 3 kolom identitas + (2 mapel * 3 komponen = 6 kolom) = 9 kolom
    // Urutan komponen aktif: MUSYAFAHAH (40%), KATABAH (40%), UH1 (20%)
    expect(headers.length).toBe(9);
    rows[0][3] = 90;
    rows[0][4] = 95;
    rows[0][5] = 80;
    rows[0][6] = 85;
    rows[0][7] = 85;
    rows[0][8] = 85;

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Nilai');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseClassGradesImportBuffer(buf, [st], [sub1, sub2], [], updatedExam);
    expect(parsed.rows[0].validToImport).toBe(true);
    expect(parsed.rows[0].gradePayloads.length).toBe(2);

    for (const p of parsed.rows[0].gradePayloads) {
      await repo.create('subject_grades', {
        period_id: smt1.id,
        class_id: st.class_id,
        student_id: st.id,
        subject_id: p.subject_id,
        component_scores: p.component_scores,
        final_score: p.final_score,
        predicate: p.predicate,
        description: p.description,
        updated_by: null,
      });
    }

    // AC 9: Target & Semester 1 vs Semester 2
    const rec = await repo.create('student_report_records', {
      period_id: smt1.id,
      class_id: st.class_id,
      student_id: st.id,
      target_kitab_status: 'LENGKAP',
      target_kitab_note: null,
      target_hafalan_progress: 'Selesai',
      target_hafalan_note: null,
      target_security_has_violation: false,
      target_security_resolved: true,
      target_security_note: null,
      target_attendance_sakit: 0,
      target_attendance_izin: 1,
      target_attendance_alpa: 0,
      target_discipline_note: 'Baik',
      homeroom_note: 'Pertahankan semangat belajar.',
      promotion_decision: null,
      is_validated: true,
      release_status_code: 'TERBIT',
      wa_sent_at: null,
    });

    const grades = await repo.list('subject_grades');
    const compSmt1 = evaluateStudentReportCompleteness(st, [sub1, sub2], grades, [rec], smt1);
    expect(compSmt1.isComplete).toBe(true);

    const smt2 = await repo.create('academic_periods', {
      academic_year: '2025/2026',
      semester: '2',
      exam_title_label: 'PENILAIAN AKHIR SEMESTER GENAP',
      is_active: true,
    });
    const compSmt2 = evaluateStudentReportCompleteness(st, [sub1, sub2], grades, [rec], smt2);
    expect(compSmt2.isComplete).toBe(false); // Wajib promotion_decision di Semester 2

    // AC 5: QR Signer dengan custom slug
    const signer = await repo.create('qr_signers', {
      full_name: 'KH. AHMAD ZAINUDDIN',
      position_title: 'KEPALA MADRASAH DINIYAH',
      identity_number: 'NIY. 001',
      custom_slug: 'kepala-madin',
      show_on_identity_page: true,
      show_on_transcript_page: true,
      sort_order: 1,
      is_active: true,
    });
    expect(signer.custom_slug).toBe('kepala-madin');

    // AC 2 & 3: Leger Kelas & Deep Link WA
    const ledger = computeClassLedger([st], [sub1, sub2], grades);
    expect(ledger[0].total_score).toBe(175);
    expect(ledger[0].average_score).toBe(87.5);
    expect(ledger[0].rank).toBe(1);

    const deepLink = buildReportDeepLink('http://localhost:5174', st.class_id, st.nis);
    const waMsg = buildReportWhatsappMessage({
      student: st,
      className: '1 Tsanawiyah Putri',
      period: smt1,
      statusMaster: null,
      schoolName: 'MADIN WHI',
      deepLink,
    });
    expect(buildWhatsappUrl(st.guardian_wa!, waMsg)).toContain('https://wa.me/6281234567890');
  });
});
