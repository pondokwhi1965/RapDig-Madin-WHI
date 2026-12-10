import { describe, it, expect, beforeEach } from 'vitest';
import { LocalRepository } from '../LocalRepository';
import type { User } from '../../types';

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

describe('LocalRepository — Integritas, Cascade & RBAC', () => {
  let repo: LocalRepository;

  beforeEach(async () => {
    localStorage.clear();
    repo = new LocalRepository();
    await repo.ensureSeeded();
  });

  it('memulai aplikasi tanpa dataset/seed awal kecuali akun superadmin', async () => {
    const users = await repo.list('users');
    expect(users.length).toBe(1);
    expect(users[0].username).toBe('superadmin');
    expect(users[0].role).toBe('SUPER_ADMIN');

    expect((await repo.list('classes')).length).toBe(0);
    expect((await repo.list('students')).length).toBe(0);
    expect((await repo.list('subjects')).length).toBe(0);
    expect((await repo.list('academic_periods')).length).toBe(0);
    expect((await repo.list('institutions')).length).toBe(0);
    expect((await repo.list('exam_settings')).length).toBe(0);
    expect((await repo.list('layout_settings')).length).toBe(0);
    expect((await repo.list('app_settings')).length).toBe(0);
    expect((await repo.list('report_status_masters')).length).toBe(0);

    // Seed kedua kali tidak memunculkan dataset atau duplikat akun
    await repo.ensureSeeded();
    expect((await repo.list('users')).length).toBe(1);
    expect((await repo.list('classes')).length).toBe(0);
    expect((await repo.list('students')).length).toBe(0);
    expect((await repo.list('subjects')).length).toBe(0);
  });

  it('menolak NIS santri duplikat dan username duplikat', async () => {
    await repo.create('students', {
      ...EXTRA_STUDENT_FIELDS,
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
      class_id: 'cls-1-tsanawiyah-pa',
      active_status: 'AKTIF',
      validation_status: 'RESIDU',
      document_verified: false,
    });

    await expect(
      repo.create('students', {
        ...EXTRA_STUDENT_FIELDS,
        e_id: null,
        nis: '20250001',
        nik: null,
        kk_number: null,
        nisn: null,
        full_name: 'SANTRI LAIN',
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
        class_id: 'cls-1-tsanawiyah-pa',
        active_status: 'AKTIF',
        validation_status: 'RESIDU',
        document_verified: false,
      })
    ).rejects.toThrow(/NIS/);
  });

  it('menyimpan nama pengampu manual di mapel dan cascade hapus kelas menghapus mapel terkait', async () => {
    const extraCls = await repo.create('classes', {
      name: 'KELAS UJI COBA',
      level_group: 'TSANAWIYAH',
      grade_number: 1,
      gender_category: 'CAMPUR',
      is_final_grade: false,
      sort_order: 99,
      is_active: true,
    });

    const subject = await repo.create('subjects', {
      class_id: extraCls.id,
      subject_name: 'Akhlak',
      kitab_name: 'Alala',
      teacher_name: 'UST. MANSUR',
      sort_order: 1,
      is_active: true,
    });
    expect(subject.teacher_name).toBe('UST. MANSUR');

    await repo.delete('classes', extraCls.id);
    const removedSubject = await repo.get('subjects', subject.id);
    expect(removedSubject).toBeNull();
  });

  it('membatasi Admin Kelas agar hanya bisa membaca/menulis kelas binaannya', async () => {
    await repo.create('students', {
      ...EXTRA_STUDENT_FIELDS,
      e_id: null,
      nis: '20250002',
      nik: null,
      kk_number: null,
      nisn: null,
      full_name: 'SITI FATIMAH',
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
      class_id: 'cls-1-tsanawiyah-pa',
      active_status: 'AKTIF',
      validation_status: 'RESIDU',
      document_verified: false,
    });

    await repo.create('students', {
      ...EXTRA_STUDENT_FIELDS,
      e_id: null,
      nis: '20250003',
      nik: null,
      kk_number: null,
      nisn: null,
      full_name: 'ZAINAB',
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
      class_id: 'cls-2-tsanawiyah-pi',
      active_status: 'AKTIF',
      validation_status: 'RESIDU',
      document_verified: false,
    });

    const adminKelas1: User = {
      id: 'u-cls1',
      username: 'admin1',
      password_hash: 'x',
      full_name: 'ADMIN KELAS 1',
      role: 'ADMIN_CLASS',
      assigned_class_ids: ['cls-1-tsanawiyah-pa'],
      is_active: true,
      created_at: '',
      updated_at: '',
    };

    repo.setActor(adminKelas1);
    const visibleStudents = await repo.list('students');
    expect(visibleStudents.some((s) => s.nis === '20250002')).toBe(true);
    expect(visibleStudents.every((s) => s.class_id === 'cls-1-tsanawiyah-pa')).toBe(true);
    expect(visibleStudents.some((s) => s.nis === '20250003')).toBe(false);

    await expect(
      repo.list('students', { class_id: 'cls-2-tsanawiyah-pi' })
    ).rejects.toThrow(/Akses ditolak/);
  });

  it('mendukung ekspor & restore JSON per kategori serta mencatat activity_logs', async () => {
    const subject = await repo.create('subjects', {
      class_id: 'cls-1-tsanawiyah-pa',
      subject_name: 'Fiqih',
      kitab_name: 'Safinatun Najah',
      teacher_name: 'UST. HASAN',
      sort_order: 1,
      is_active: true,
    });
    await repo.logActivity('CREATE_SUBJECT', `Menambah ${subject.subject_name}`);

    const backupMaster = await repo.exportCategory('MASTER_DATA');
    expect(Array.isArray(backupMaster.subjects)).toBe(true);
    const initialCount = backupMaster.subjects.length;
    expect(initialCount).toBe(1);

    await repo.delete('subjects', subject.id);
    expect((await repo.list('subjects')).length).toBe(initialCount - 1);

    await repo.importCategory('MASTER_DATA', backupMaster);
    const restoredSubjects = await repo.list('subjects');
    expect(restoredSubjects.length).toBe(initialCount);
    expect(restoredSubjects.find((s) => s.id === subject.id)?.teacher_name).toBe('UST. HASAN');

    const logs = await repo.list('activity_logs');
    expect(logs.some((l) => l.action_type === 'CREATE_SUBJECT')).toBe(true);
  });

  it('tidak menyuntikkan ulang dataset demo saat database lama yang sudah seeded dimuat ulang', async () => {
    localStorage.setItem(
      'rapdig_whi_db_v1',
      JSON.stringify({
        version: 1,
        seeded: true,
        data: {
          classes: [{ id: 'cls-1-mts-putri', name: '1 Tsanawiyah Putri' }],
          students: [],
          subjects: [],
          teachers: [{ id: 't1', full_name: 'UST. LAMA' }],
        },
      })
    );
    const migratedRepo = new LocalRepository();
    await migratedRepo.ensureSeeded();
    const classes = await migratedRepo.list('classes');
    const students = await migratedRepo.list('students');
    const subjects = await migratedRepo.list('subjects');
    expect(classes.length).toBe(1);
    expect(students.length).toBe(0);
    expect(subjects.length).toBe(0);
  });

  it('menolak hapus mapel yang masih memiliki nilai terisi serta kelas yang masih memiliki santri', async () => {
    const period = await repo.create('academic_periods', {
      academic_year: '2026/2027',
      semester: '1',
      exam_title_label: 'Imtihan',
      is_active: true,
    });
    const cls = await repo.create('classes', {
      name: '1 TSANAWIYAH',
      level_group: 'TSANAWIYAH',
      grade_number: 1,
      gender_category: 'CAMPUR',
      is_final_grade: false,
      sort_order: 1,
      is_active: true,
    });
    const st = await repo.create('students', {
      ...EXTRA_STUDENT_FIELDS,
      e_id: null,
      nis: '20260001',
      nik: null,
      kk_number: null,
      nisn: null,
      full_name: 'SANTRI UJI',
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
      class_id: cls.id,
      active_status: 'AKTIF',
      validation_status: 'VALID',
      document_verified: false,
    });
    const sub = await repo.create('subjects', {
      class_id: cls.id,
      subject_name: 'Fiqih',
      kitab_name: 'Safinah',
      teacher_name: null,
      sort_order: 1,
      is_active: true,
    });
    const grade = await repo.create('subject_grades', {
      period_id: period.id,
      class_id: cls.id,
      student_id: st.id,
      subject_id: sub.id,
      component_scores: { MUSYAFAHAH: 0 },
      final_score: 0,
      predicate: 'D',
      description: null,
      updated_by: null,
    });

    // Tidak bisa hapus mapel selama nilai masih terisi (termasuk 0)
    await expect(repo.delete('subjects', sub.id)).rejects.toThrow(/nilai yang terisi/i);

    // Tidak bisa hapus kelas selama masih ada santri
    await expect(repo.delete('classes', cls.id)).rejects.toThrow(/memiliki santri/i);

    // Kosongkan nilai menjadi null ("-"), lalu mapel bisa dihapus
    await repo.update('subject_grades', grade.id, {
      component_scores: { MUSYAFAHAH: null },
      final_score: null,
      predicate: null,
    });
    await repo.delete('subjects', sub.id);
    expect(await repo.get('subjects', sub.id)).toBeNull();
  });
});
