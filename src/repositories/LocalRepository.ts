import {
  DB_SCHEMA_VERSION,
  DB_STORAGE_KEY,
  DEFAULT_CLASSES,
  DEFAULT_EXAM_COMPONENTS,
  DEFAULT_IDENTITY_FIELDS_CONFIG,
  DEFAULT_INSTITUTION,
  DEFAULT_PREDICATE_RULES,
  DEFAULT_REPORT_STATUSES,
  DEFAULT_TARGET_ASPECTS_CONFIG,
  IDB_NAME,
  IDB_STORE_NAME,
} from '../constants';
import { INITIAL_STUDENTS_CSV } from '../constants/initialStudentsCsv';
import { DEFAULT_SUBJECTS } from '../constants/initialSubjects';
import type {
  AcademicPeriod,
  ActivityLog,
  AppSettings,
  BackupCategory,
  ClassRoom,
  EntityMap,
  EntityName,
  ExamSettings,
  Institution,
  LayoutSettings,
  QrSigner,
  ReportStatusMaster,
  Student,
  StudentReportRecord,
  Subject,
  SubjectGrade,
  User,
} from '../types';
import { generateUuid, hashPassword } from '../utils/crypto';
import { parseStudentCsvText } from '../utils/excelHelper';
import { canUserAccessClass } from '../utils/roleHelper';
import type { IDataRepository, ListFilter } from './IDataRepository';

interface LocalDbSchema {
  version: number;
  seeded: boolean;
  data: {
    [K in EntityName]: EntityMap[K][];
  };
}

function createEmptyDb(): LocalDbSchema {
  return {
    version: DB_SCHEMA_VERSION,
    seeded: false,
    data: {
      institutions: [],
      academic_periods: [],
      users: [],
      classes: [],
      homeroom_teachers: [],
      students: [],
      subjects: [],
      exam_settings: [],
      subject_grades: [],
      student_report_records: [],
      report_status_masters: [],
      qr_signers: [],
      layout_settings: [],
      activity_logs: [],
      approval_requests: [],
      grade_locks: [],
      restore_points: [],
      app_settings: [],
    },
  };
}

const CLASS_SCOPED_ENTITIES: EntityName[] = [
  'students',
  'subjects',
  'homeroom_teachers',
  'subject_grades',
  'student_report_records',
];

const MASTER_DATA_ENTITIES: EntityName[] = [
  'institutions',
  'academic_periods',
  'classes',
  'homeroom_teachers',
  'students',
  'subjects',
];

const GRADES_TARGET_ENTITIES: EntityName[] = [
  'subject_grades',
  'student_report_records',
];

const SYSTEM_SETTINGS_ENTITIES: EntityName[] = [
  'users',
  'exam_settings',
  'report_status_masters',
  'qr_signers',
  'layout_settings',
  'activity_logs',
  'approval_requests',
  'grade_locks',
  'app_settings',
];

export class LocalRepository implements IDataRepository {
  private actor: User | null = null;
  private memoryFallbackAssets = new Map<string, string>();

  setActor(actor: User | null): void {
    this.actor = actor;
  }

  private readDb(): LocalDbSchema {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return createEmptyDb();
    try {
      const parsed = JSON.parse(raw) as LocalDbSchema;
      if (!parsed.version || parsed.version < DB_SCHEMA_VERSION) {
        const migrated = this.migrateDb(parsed);
        this.writeDb(migrated);
        return migrated;
      }
      // Ensure all entity arrays exist
      const empty = createEmptyDb();
      return {
        ...empty,
        ...parsed,
        data: { ...empty.data, ...parsed.data },
      };
    } catch {
      return createEmptyDb();
    }
  }

  private buildInitialSubjects(now: string): Subject[] {
    return DEFAULT_SUBJECTS.map((s) => ({
      ...s,
      created_at: now,
      updated_at: now,
    }));
  }

  private buildSeedClasses(now: string): ClassRoom[] {
    return DEFAULT_CLASSES.map((cls) => ({
      ...cls,
      created_at: now,
      updated_at: now,
    }));
  }

  private buildInitialStudents(classes: ClassRoom[], now: string): Student[] {
    const parsedRows = parseStudentCsvText(INITIAL_STUDENTS_CSV, classes);
    const seenNis = new Set<string>();
    const students: Student[] = [];

    for (const row of parsedRows) {
      if (!row.validToImport || !row.normalizedStudent) continue;
      const n = row.normalizedStudent;
      if (!n.nis || !n.full_name || !n.class_id) continue;
      if (seenNis.has(n.nis)) continue;
      seenNis.add(n.nis);

      students.push({
        id: `std-${n.nis}`,
        e_id: n.e_id ?? null,
        nis: n.nis,
        nik: n.nik ?? null,
        kk_number: n.kk_number ?? null,
        nisn: n.nisn ?? null,
        full_name: n.full_name,
        gender: n.gender ?? 'L',
        birth_place: n.birth_place ?? null,
        birth_date: n.birth_date ?? null,
        child_order: n.child_order ?? null,
        siblings_count: n.siblings_count ?? null,
        entry_date: n.entry_date ?? null,
        asrama: n.asrama ?? null,
        previous_school: n.previous_school ?? null,
        previous_school_npsn: n.previous_school_npsn ?? null,
        previous_school_address: n.previous_school_address ?? null,
        formal_education_level: n.formal_education_level ?? null,
        formal_class: n.formal_class ?? null,
        address_street: n.address_street ?? null,
        address_rt: n.address_rt ?? null,
        address_rw: n.address_rw ?? null,
        address_village: n.address_village ?? null,
        address_district: n.address_district ?? null,
        address_city: n.address_city ?? null,
        address_province: n.address_province ?? null,
        address_postal_code: n.address_postal_code ?? null,
        father_name: n.father_name ?? null,
        father_nik: n.father_nik ?? null,
        father_status: n.father_status ?? null,
        father_birth_place: n.father_birth_place ?? null,
        father_birth_date: n.father_birth_date ?? null,
        father_education: n.father_education ?? null,
        father_occupation: n.father_occupation ?? null,
        father_income: n.father_income ?? null,
        father_phone: n.father_phone ?? null,
        mother_name: n.mother_name ?? null,
        mother_nik: n.mother_nik ?? null,
        mother_status: n.mother_status ?? null,
        mother_birth_place: n.mother_birth_place ?? null,
        mother_birth_date: n.mother_birth_date ?? null,
        mother_education: n.mother_education ?? null,
        mother_occupation: n.mother_occupation ?? null,
        mother_income: n.mother_income ?? null,
        mother_phone: n.mother_phone ?? null,
        guardian_name: n.guardian_name ?? null,
        guardian_nik: n.guardian_nik ?? null,
        guardian_birth_place: n.guardian_birth_place ?? null,
        guardian_birth_date: n.guardian_birth_date ?? null,
        guardian_education: n.guardian_education ?? null,
        guardian_occupation: n.guardian_occupation ?? null,
        guardian_income: n.guardian_income ?? null,
        guardian_phone: n.guardian_phone ?? null,
        guardian_wa: n.guardian_wa ?? null,
        email: n.email ?? null,
        class_id: n.class_id,
        active_status: n.active_status ?? 'AKTIF',
        validation_status: n.validation_status ?? 'RESIDU',
        document_verified: n.document_verified ?? false,
        created_at: now,
        updated_at: now,
      });
    }
    return students;
  }

  private migrateDb(oldDb: LocalDbSchema): LocalDbSchema {
    const empty = createEmptyDb();
    const now = new Date().toISOString();
    const migratedData: LocalDbSchema['data'] = {
      ...empty.data,
      ...(oldDb.data ?? {}),
    };

    if (!oldDb.version || oldDb.version < 2) {
      const legacySeedClassIds = new Set([
        'cls-1-mts-putri',
        'cls-2-mts-putri',
        'cls-3-mts-putri',
        'cls-1-mts-putra',
        'cls-1-ma',
        'cls-2-ma',
        'cls-3-ma',
      ]);
      const seedClasses = this.buildSeedClasses(now);
      const seedClassIds = new Set(seedClasses.map((c) => c.id));
      const customClasses = (migratedData.classes ?? [])
        .filter((c) => !legacySeedClassIds.has(c.id) && !seedClassIds.has(c.id))
        .map((c) => ({
          ...c,
          gender_category: c.gender_category ?? ('CAMPUR' as const),
        }));
      migratedData.classes = [...seedClasses, ...customClasses];

      const existingNis = new Set((migratedData.students ?? []).map((s) => s.nis));
      const seededStudents = this.buildInitialStudents(migratedData.classes, now);
      const newStudents = seededStudents.filter((s) => !existingNis.has(s.nis));
      migratedData.students = [...(migratedData.students ?? []), ...newStudents];

      migratedData.layout_settings = (migratedData.layout_settings ?? []).map((layout) => {
        const existingKeys = new Set(layout.identity_fields_config.map((f) => f.key));
        const extraFields = DEFAULT_IDENTITY_FIELDS_CONFIG.filter((f) => !existingKeys.has(f.key));
        return extraFields.length > 0
          ? {
            ...layout,
            identity_fields_config: [...layout.identity_fields_config, ...extraFields],
            updated_at: now,
          }
          : layout;
      });
    }

    if (!oldDb.version || oldDb.version < 3) {
      const legacyTeachers = (
        (oldDb.data as Record<string, Array<{ id: string; full_name?: string }>> | undefined)
          ?.teachers ?? []
      );
      const legacyTeacherNameById = new Map(
        legacyTeachers.map((t) => [t.id, t.full_name ?? ''])
      );

      migratedData.subjects = (migratedData.subjects ?? []).map((s) => {
        const legacy = s as unknown as { teacher_id?: string | null; teacher_name?: string | null };
        const resolvedName =
          legacy.teacher_name ??
          (legacy.teacher_id ? legacyTeacherNameById.get(legacy.teacher_id) || null : null);
        return {
          id: s.id,
          class_id: s.class_id,
          subject_name: s.subject_name,
          kitab_name: s.kitab_name,
          teacher_name: resolvedName,
          sort_order: s.sort_order,
          is_active: s.is_active,
          created_at: s.created_at,
          updated_at: s.updated_at,
        };
      });

      migratedData.homeroom_teachers = (migratedData.homeroom_teachers ?? []).map((h) => {
        const legacy = h as unknown as { teacher_id?: string; teacher_name?: string };
        const resolvedName =
          legacy.teacher_name ??
          (legacy.teacher_id ? legacyTeacherNameById.get(legacy.teacher_id) ?? '' : '');
        return {
          id: h.id,
          class_id: h.class_id,
          teacher_name: resolvedName,
          period_id: h.period_id,
          is_active: h.is_active,
          created_at: h.created_at,
          updated_at: h.updated_at,
        };
      });
    }

    if (!oldDb.version || oldDb.version < 4) {
      const existingKeys = new Set(
        (migratedData.subjects ?? []).map(
          (s) => `${s.class_id}::${s.subject_name.toUpperCase()}::${(s.kitab_name ?? '').toUpperCase()}`
        )
      );
      const seedSubjects = this.buildInitialSubjects(now).filter(
        (s) =>
          !existingKeys.has(
            `${s.class_id}::${s.subject_name.toUpperCase()}::${(s.kitab_name ?? '').toUpperCase()}`
          )
      );
      migratedData.subjects = [...(migratedData.subjects ?? []), ...seedSubjects];
    }

    if (!oldDb.version || oldDb.version < 5) {
      const seedClasses = this.buildSeedClasses(now);
      const classById = new Set((migratedData.classes ?? []).map((c) => c.id));
      const missingClasses = seedClasses.filter((c) => !classById.has(c.id));
      if (missingClasses.length > 0) {
        migratedData.classes = [...(migratedData.classes ?? []), ...missingClasses];
      }

      const existingNis = new Set((migratedData.students ?? []).map((s) => s.nis));
      const missingStudents = this.buildInitialStudents(migratedData.classes, now).filter(
        (s) => !existingNis.has(s.nis)
      );
      if (missingStudents.length > 0) {
        migratedData.students = [...(migratedData.students ?? []), ...missingStudents];
      }

      const existingSubKeys = new Set(
        (migratedData.subjects ?? []).map(
          (s) => `${s.class_id}::${s.subject_name.toUpperCase()}::${(s.kitab_name ?? '').toUpperCase()}`
        )
      );
      const missingSubjects = this.buildInitialSubjects(now).filter(
        (s) =>
          !existingSubKeys.has(
            `${s.class_id}::${s.subject_name.toUpperCase()}::${(s.kitab_name ?? '').toUpperCase()}`
          )
      );
      if (missingSubjects.length > 0) {
        migratedData.subjects = [...(migratedData.subjects ?? []), ...missingSubjects];
      }
    }

    if (!oldDb.version || oldDb.version < 6) {
      migratedData.academic_periods = (migratedData.academic_periods ?? []).map((p) =>
        p.id === 'period-2025-2026-s1' ||
        (p.academic_year === '2025/2026' &&
          p.semester === '1' &&
          p.exam_title_label === 'PENILAIAN AKHIR SEMESTER GANJIL')
          ? {
              ...p,
              academic_year: '2026/2027',
              exam_title_label: 'UJIAN SEMESTER GANJIL',
              updated_at: now,
            }
          : p
      );
    }

    if (!oldDb.version || oldDb.version < 7) {
      migratedData.approval_requests = migratedData.approval_requests ?? [];
      migratedData.grade_locks = migratedData.grade_locks ?? [];
      migratedData.restore_points = migratedData.restore_points ?? [];
      migratedData.app_settings = migratedData.app_settings ?? [];
    }

    return {
      version: DB_SCHEMA_VERSION,
      seeded: Boolean(oldDb.seeded),
      data: migratedData,
    };
  }

  private writeDb(db: LocalDbSchema): void {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  }

  private assertCanAccessClass(db: LocalDbSchema, classId: string): void {
    if (!this.actor) return;
    if (this.actor.role === 'SUPER_ADMIN' || this.actor.role === 'ADMIN_UNIT') return;
    const cls = db.data.classes.find((c) => c.id === classId);
    if (!canUserAccessClass(this.actor, cls, classId)) {
      throw new Error('Akses ditolak: Anda tidak memiliki hak akses untuk kelas ini.');
    }
  }

  private assertUnique<K extends EntityName>(
    db: LocalDbSchema,
    entity: K,
    candidate: Partial<EntityMap[K]>,
    excludeId?: string
  ): void {
    const list = db.data[entity] as unknown as Array<Record<string, unknown>>;
    if (entity === 'students') {
      const nis = (candidate as Partial<Student>).nis;
      if (nis && list.some((s) => s.id !== excludeId && s.nis === nis)) {
        throw new Error(`NIS "${nis}" sudah terdaftar pada santri lain.`);
      }
    }
    if (entity === 'users') {
      const username = (candidate as Partial<User>).username?.toLowerCase();
      if (
        username &&
        list.some((u) => u.id !== excludeId && String(u.username).toLowerCase() === username)
      ) {
        throw new Error(`Username "${username}" sudah digunakan oleh akun lain.`);
      }
    }
    if (entity === 'qr_signers') {
      const slug = (candidate as Partial<QrSigner>).custom_slug?.toLowerCase();
      if (
        slug &&
        list.some((q) => q.id !== excludeId && String(q.custom_slug).toLowerCase() === slug)
      ) {
        throw new Error(`Slug QR "/ttd/${slug}" sudah digunakan oleh penandatangan lain.`);
      }
    }
    if (entity === 'report_status_masters') {
      const code = (candidate as Partial<ReportStatusMaster>).code;
      if (code && list.some((r) => r.id !== excludeId && r.code === code)) {
        throw new Error(`Kode status rapor "${code}" sudah terdaftar.`);
      }
    }
    if (entity === 'subject_grades') {
      const g = candidate as Partial<SubjectGrade>;
      if (
        g.period_id &&
        g.student_id &&
        g.subject_id &&
        list.some(
          (item) =>
            item.id !== excludeId &&
            item.period_id === g.period_id &&
            item.student_id === g.student_id &&
            item.subject_id === g.subject_id
        )
      ) {
        throw new Error('Nilai untuk santri, mata pelajaran, dan periode ini sudah ada.');
      }
    }
    if (entity === 'student_report_records') {
      const r = candidate as Partial<StudentReportRecord>;
      if (
        r.period_id &&
        r.student_id &&
        list.some(
          (item) =>
            item.id !== excludeId &&
            item.period_id === r.period_id &&
            item.student_id === r.student_id
        )
      ) {
        throw new Error('Catatan rapor santri pada periode ini sudah ada.');
      }
    }
  }

  async ensureSeeded(): Promise<void> {
    const db = this.readDb();
    const now = new Date().toISOString();

    const hasSuperadmin = db.data.users.some((u) => u.username.toLowerCase() === 'superadmin');
    if (db.seeded && db.data.users.length > 0 && !hasSuperadmin) {
      const legacyDefault = db.data.users.find(
        (u) => u.id === 'user-super-admin' && u.username.toLowerCase() === 'admin'
      );
      const defaultPassHash = await hashPassword('superadmin123');
      if (legacyDefault) {
        legacyDefault.username = 'superadmin';
        legacyDefault.password_hash = defaultPassHash;
        legacyDefault.plain_password = 'superadmin123';
        legacyDefault.full_name = 'Super Admin';
        legacyDefault.updated_at = now;
        this.writeDb(db);
      }
    }

    // Standardize label & code Kitabah/Kitaba -> Katabah on existing records
    let labelUpdated = false;
    for (const es of db.data.exam_settings) {
      for (const comp of es.components) {
        if (comp.code === 'KITABAH' || /kitaba/i.test(comp.label)) {
          comp.code = 'KATABAH';
          comp.label = 'Katabah';
          labelUpdated = true;
        }
      }
    }
    for (const g of db.data.subject_grades) {
      if (g.component_scores && 'KITABAH' in g.component_scores) {
        const legacyVal = g.component_scores['KITABAH'];
        if (g.component_scores['KATABAH'] === undefined) {
          g.component_scores['KATABAH'] = legacyVal;
        }
        delete g.component_scores['KITABAH'];
        labelUpdated = true;
      }
    }
    for (const st of db.data.report_status_masters) {
      if (st.code === 'TAHAP_KITABAH' || /kitaba/i.test(st.title) || /kitaba/i.test(st.message_body)) {
        st.code = 'TAHAP_KATABAH';
        st.title = 'Masih Tahap Ujian Katabah';
        st.message_body = 'Santri yang bersangkutan masih dalam proses penyelesaian ujian tulis (Katabah).';
        st.action_instruction = 'Mohon menunggu hingga ujian Katabah selesai dan nilai direkap oleh pengurus Madin.';
        labelUpdated = true;
      }
    }
    if (labelUpdated) {
      this.writeDb(db);
    }

    if (
      db.seeded &&
      db.data.classes.length > 0 &&
      db.data.students.length > 0 &&
      db.data.subjects.length > 0 &&
      db.data.users.length > 0
    ) {
      return;
    }

    if (db.data.institutions.length === 0) {
      const inst: Institution = {
        id: 'inst-whi-default',
        ...DEFAULT_INSTITUTION,
        created_at: now,
        updated_at: now,
      };
      db.data.institutions.push(inst);
    }

    if (db.data.classes.length === 0) {
      db.data.classes.push(...this.buildSeedClasses(now));
    }

    if (db.data.students.length === 0) {
      db.data.students.push(...this.buildInitialStudents(db.data.classes, now));
    }

    if (db.data.subjects.length === 0) {
      db.data.subjects.push(...this.buildInitialSubjects(now));
    }

    if (db.data.academic_periods.length === 0) {
      const period: AcademicPeriod = {
        id: 'period-2026-2027-s1',
        academic_year: '2026/2027',
        semester: '1',
        exam_title_label: 'UJIAN SEMESTER GANJIL',
        is_active: true,
        created_at: now,
        updated_at: now,
      };
      db.data.academic_periods.push(period);
    }

    const activePeriod = db.data.academic_periods.find((p) => p.is_active) ?? db.data.academic_periods[0];

    if (db.data.exam_settings.length === 0 && activePeriod) {
      const examSetting: ExamSettings = {
        id: 'exam-setting-default',
        period_id: activePeriod.id,
        calculation_mode: 'AVERAGE',
        components: DEFAULT_EXAM_COMPONENTS,
        predicate_rules: DEFAULT_PREDICATE_RULES,
        created_at: now,
        updated_at: now,
      };
      db.data.exam_settings.push(examSetting);
    }

    if (db.data.report_status_masters.length === 0) {
      for (const status of DEFAULT_REPORT_STATUSES) {
        db.data.report_status_masters.push({
          ...status,
          id: status.code,
          created_at: now,
          updated_at: now,
        });
      }
    }

    if (db.data.layout_settings.length === 0) {
      const layout: LayoutSettings = {
        id: 'layout-default',
        kop_image_ref: null,
        logo_image_ref: null,
        footer_image_ref: null,
        footer_placement: {
          cover: true,
          identity: true,
          transcript: true,
          portal: true,
        },
        paper_size: 'A4',
        print_margin_mm: 12,
        show_class_ledger_in_portal: true,
        identity_fields_config: DEFAULT_IDENTITY_FIELDS_CONFIG,
        target_aspects_config: DEFAULT_TARGET_ASPECTS_CONFIG,
        created_at: now,
        updated_at: now,
      };
      db.data.layout_settings.push(layout);
    }

    if (db.data.app_settings.length === 0) {
      const defaultAppSetting: AppSettings = {
        id: 'app-settings-default',
        app_name: 'Rapor Digital',
        app_subtitle: 'Madin PP. Wahyu Hidayatul Islam',
        secretariat_wa: '6285854772280',
        bg_image_ref: null,
        bg_target: 'NONE',
        logo_size_px: 85,
        show_footer_text: false,
        enable_portal_manual: true,
        enable_portal_qr_scan: true,
        created_at: now,
        updated_at: now,
      };
      db.data.app_settings.push(defaultAppSetting);
    }

    if (db.data.users.length === 0) {
      const defaultPassHash = await hashPassword('superadmin123');
      const superAdmin: User = {
        id: 'user-super-admin',
        username: 'superadmin',
        password_hash: defaultPassHash,
        plain_password: 'superadmin123',
        full_name: 'Super Admin',
        role: 'SUPER_ADMIN',
        assigned_class_ids: null,
        is_active: true,
        created_at: now,
        updated_at: now,
      };
      db.data.users.push(superAdmin);
    }

    db.seeded = true;
    this.writeDb(db);
  }

  async get<K extends EntityName>(entity: K, id: string): Promise<EntityMap[K] | null> {
    const db = this.readDb();
    const found = db.data[entity].find((item) => item.id === id) ?? null;
    if (!found) return null;

    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const cid = (found as unknown as { class_id?: string }).class_id;
      if (cid) this.assertCanAccessClass(db, cid);
    }
    return found;
  }

  async list<K extends EntityName>(
    entity: K,
    filter?: ListFilter<EntityMap[K]>
  ): Promise<EntityMap[K][]> {
    const db = this.readDb();
    let items = [...db.data[entity]] as unknown as EntityMap[K][];

    if (this.actor && this.actor.role !== 'SUPER_ADMIN' && this.actor.role !== 'ADMIN_UNIT') {
      const classMap = new Map(db.data.classes.map((c) => [c.id, c]));
      if (CLASS_SCOPED_ENTITIES.includes(entity)) {
        items = items.filter((item) => {
          const cid = (item as unknown as { class_id: string }).class_id;
          return canUserAccessClass(this.actor, classMap.get(cid), cid);
        });
      } else if (entity === 'classes') {
        items = items.filter((item) =>
          canUserAccessClass(this.actor, item as unknown as ClassRoom, item.id)
        );
      }
    }

    if (filter?.period_id) {
      items = items.filter(
        (item) => (item as unknown as { period_id?: string }).period_id === filter.period_id
      );
    }
    if (filter?.class_id) {
      if (this.actor && this.actor.role !== 'SUPER_ADMIN') {
        this.assertCanAccessClass(db, filter.class_id);
      }
      items = items.filter(
        (item) => (item as unknown as { class_id?: string }).class_id === filter.class_id
      );
    }
    if (filter?.predicate) {
      items = items.filter(filter.predicate);
    }

    return items;
  }

  async create<K extends EntityName>(
    entity: K,
    data: Omit<EntityMap[K], 'id' | 'created_at' | 'updated_at'> & { id?: string }
  ): Promise<EntityMap[K]> {
    const db = this.readDb();

    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const cid = (data as unknown as { class_id?: string }).class_id;
      if (cid) this.assertCanAccessClass(db, cid);
    }

    this.assertUnique(db, entity, data as Partial<EntityMap[K]>);

    const now = new Date().toISOString();
    const record = {
      ...data,
      id: data.id ?? generateUuid(),
      created_at: now,
      updated_at: now,
    } as EntityMap[K];

    db.data[entity].push(record);
    this.writeDb(db);
    return record;
  }

  async update<K extends EntityName>(
    entity: K,
    id: string,
    patch: Partial<EntityMap[K]>
  ): Promise<EntityMap[K]> {
    const db = this.readDb();
    const idx = db.data[entity].findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error(`Data tidak ditemukan pada ${entity}.`);
    }

    const existing = db.data[entity][idx];
    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const existingCid = (existing as unknown as { class_id?: string }).class_id;
      if (existingCid) this.assertCanAccessClass(db, existingCid);
      const nextCid = (patch as unknown as { class_id?: string }).class_id;
      if (nextCid) this.assertCanAccessClass(db, nextCid);
    }

    const merged = {
      ...existing,
      ...patch,
      id: existing.id,
      updated_at: new Date().toISOString(),
    } as EntityMap[K];

    this.assertUnique(db, entity, merged, existing.id);
    db.data[entity][idx] = merged;
    this.writeDb(db);
    return merged;
  }

  async delete<K extends EntityName>(entity: K, id: string): Promise<void> {
    const db = this.readDb();
    const existing = db.data[entity].find((item) => item.id === id);
    if (!existing) return;

    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const cid = (existing as unknown as { class_id?: string }).class_id;
      if (cid) this.assertCanAccessClass(db, cid);
    }

    // Cascade sesuai DDL Blueprint §4.1
    if (entity === 'classes') {
      db.data.subjects = db.data.subjects.filter((s) => s.class_id !== id);
      db.data.homeroom_teachers = db.data.homeroom_teachers.filter((h) => h.class_id !== id);
      const studentIdsInClass = new Set(
        db.data.students.filter((st) => st.class_id === id).map((st) => st.id)
      );
      if (studentIdsInClass.size > 0) {
        throw new Error('Kelas masih memiliki santri. Pindahkan atau hapus santri terlebih dahulu.');
      }
    }

    if (entity === 'students') {
      db.data.subject_grades = db.data.subject_grades.filter((g) => g.student_id !== id);
      db.data.student_report_records = db.data.student_report_records.filter(
        (r) => r.student_id !== id
      );
    }

    if (entity === 'subjects') {
      db.data.subject_grades = db.data.subject_grades.filter((g) => g.subject_id !== id);
    }

    (db.data as Record<EntityName, unknown[]>)[entity] = db.data[entity].filter(
      (item) => item.id !== id
    );
    this.writeDb(db);
  }

  async batchUpsert<K extends EntityName>(
    entity: K,
    items: Array<Partial<EntityMap[K]> & { id?: string }>,
    matchBy?: (existing: EntityMap[K], incoming: Partial<EntityMap[K]>) => boolean
  ): Promise<{ inserted: number; updated: number }> {
    let inserted = 0;
    let updated = 0;

    for (const incoming of items) {
      const db = this.readDb();
      const existing = db.data[entity].find((ex) =>
        matchBy ? matchBy(ex, incoming) : incoming.id ? ex.id === incoming.id : false
      );

      if (existing) {
        await this.update(entity, existing.id, incoming as Partial<EntityMap[K]>);
        updated += 1;
      } else {
        await this.create(
          entity,
          incoming as Omit<EntityMap[K], 'id' | 'created_at' | 'updated_at'> & { id?: string }
        );
        inserted += 1;
      }
    }

    return { inserted, updated };
  }

  async getByPeriodAndClass<
    K extends 'subject_grades' | 'student_report_records' | 'homeroom_teachers'
  >(entity: K, periodId: string, classId: string): Promise<EntityMap[K][]> {
    return this.list(entity, { period_id: periodId, class_id: classId });
  }

  async logActivity(
    actionType: string,
    description: string,
    overrideActor?: { user_id: string | null; actor_name: string },
    securityMeta?: {
      security_location?: ActivityLog['security_location'];
      security_photo_data_url?: string | null;
      public_nis?: string | null;
      public_student_name?: string | null;
      public_class_name?: string | null;
    }
  ): Promise<void> {
    const db = this.readDb();
    const now = new Date().toISOString();
    const log: ActivityLog = {
      id: generateUuid(),
      user_id: overrideActor ? overrideActor.user_id : (this.actor?.id ?? null),
      actor_name: overrideActor ? overrideActor.actor_name : (this.actor?.full_name ?? 'SISTEM'),
      action_type: actionType,
      description,
      ...(securityMeta?.security_location ? { security_location: securityMeta.security_location } : {}),
      ...(securityMeta?.security_photo_data_url
        ? { security_photo_data_url: securityMeta.security_photo_data_url }
        : {}),
      ...(securityMeta?.public_nis ? { public_nis: securityMeta.public_nis } : {}),
      ...(securityMeta?.public_student_name ? { public_student_name: securityMeta.public_student_name } : {}),
      ...(securityMeta?.public_class_name ? { public_class_name: securityMeta.public_class_name } : {}),
      created_at: now,
      updated_at: now,
    };
    db.data.activity_logs.unshift(log);
    this.writeDb(db);
  }

  private openIdb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB tidak tersedia'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async saveImageAsset(key: string, dataUrl: string): Promise<string> {
    try {
      const db = await this.openIdb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
        tx.objectStore(IDB_STORE_NAME).put(dataUrl, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      this.memoryFallbackAssets.set(key, dataUrl);
    }
    return key;
  }

  async getImageAsset(key: string): Promise<string | null> {
    try {
      const db = await this.openIdb();
      return await new Promise<string | null>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE_NAME, 'readonly');
        const req = tx.objectStore(IDB_STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return this.memoryFallbackAssets.get(key) ?? null;
    }
  }

  async deleteImageAsset(key: string): Promise<void> {
    try {
      const db = await this.openIdb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
        tx.objectStore(IDB_STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      this.memoryFallbackAssets.delete(key);
    }
  }

  private getCategoryEntities(category: BackupCategory): EntityName[] {
    if (category === 'MASTER_DATA') return MASTER_DATA_ENTITIES;
    if (category === 'GRADES_AND_TARGETS') return GRADES_TARGET_ENTITIES;
    return SYSTEM_SETTINGS_ENTITIES;
  }

  async exportCategory(category: BackupCategory): Promise<Record<string, unknown[]>> {
    const db = this.readDb();
    const entities = this.getCategoryEntities(category);
    const out: Record<string, unknown[]> = {};
    for (const ent of entities) {
      out[ent] = db.data[ent];
    }
    return out;
  }

  async importCategory(category: BackupCategory, payload: Record<string, unknown[]>): Promise<void> {
    const db = this.readDb();
    const entities = this.getCategoryEntities(category);
    for (const ent of entities) {
      if (Array.isArray(payload[ent])) {
        (db.data as Record<string, unknown[]>)[ent] = payload[ent];
      }
    }
    this.writeDb(db);
  }

  async exportAllSnapshot(): Promise<string> {
    const db = this.readDb();
    return JSON.stringify({
      version: db.version,
      exported_at: new Date().toISOString(),
      data: db.data,
    });
  }

  async importAllSnapshot(snapshotJson: string): Promise<void> {
    const parsed = JSON.parse(snapshotJson) as { data?: Partial<LocalDbSchema['data']> };
    if (!parsed || typeof parsed !== 'object' || !parsed.data) {
      throw new Error('Format snapshot restore point tidak valid.');
    }
    const base = createEmptyDb();
    const nextData = { ...base.data };
    for (const key of Object.keys(nextData) as EntityName[]) {
      const incomingArr = parsed.data[key];
      if (Array.isArray(incomingArr)) {
        (nextData as Record<EntityName, unknown[]>)[key] = incomingArr;
      }
    }
    this.writeDb({
      version: DB_SCHEMA_VERSION,
      seeded: true,
      data: nextData,
    });
  }

  async formatGradesOnly(): Promise<void> {
    const db = this.readDb();
    db.data.subject_grades = [];
    db.data.student_report_records = [];
    db.data.grade_locks = [];
    db.data.approval_requests = db.data.approval_requests.filter(
      (req) => req.request_type !== 'UNLOCK_GRADE_EDIT'
    );
    this.writeDb(db);
  }

  async resetAllExceptSuperAdmin(): Promise<void> {
    const now = new Date().toISOString();
    const empty = createEmptyDb();
    const defaultPassHash = await hashPassword('superadmin123');
    const superAdmin: User = {
      id: 'user-super-admin',
      username: 'superadmin',
      password_hash: defaultPassHash,
      plain_password: 'superadmin123',
      full_name: 'Super Admin',
      role: 'SUPER_ADMIN',
      assigned_class_ids: null,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    empty.data.users = [superAdmin];
    empty.seeded = true;
    this.writeDb(empty);
  }
}
