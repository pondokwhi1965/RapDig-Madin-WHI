import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  DB_SCHEMA_VERSION,
  DEFAULT_CLASSES,
  DEFAULT_EXAM_COMPONENTS,
  DEFAULT_IDENTITY_FIELDS_CONFIG,
  DEFAULT_INSTITUTION,
  DEFAULT_PREDICATE_RULES,
  DEFAULT_REPORT_STATUSES,
  DEFAULT_TARGET_ASPECTS_CONFIG,
} from '../constants';
import { INITIAL_STUDENTS_CSV } from '../constants/initialStudentsCsv';
import { DEFAULT_SUBJECTS } from '../constants/initialSubjects';
import { firebaseApp } from '../lib/firebase';
import { withQuotaGuard } from '../utils/dbQuotaHelper';
import type {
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

const ALL_ENTITIES: EntityName[] = [
  'institutions',
  'academic_periods',
  'classes',
  'homeroom_teachers',
  'students',
  'subjects',
  'subject_grades',
  'student_report_records',
  'report_status_masters',
  'exam_settings',
  'qr_signers',
  'layout_settings',
  'users',
  'activity_logs',
  'approval_requests',
  'grade_locks',
  'restore_points',
  'app_settings',
];

const COLLECTION_PREFIX = 'rapdig_';
const ASSETS_COLLECTION = 'rapdig_assets';
const BATCH_CHUNK_SIZE = 400;

type BatchOp =
  | { type: 'set'; entity: EntityName; id: string; data: Record<string, unknown> }
  | { type: 'delete'; entity: EntityName; id: string };

/**
 * Menghapus properti `undefined` secara rekursif agar aman disimpan ke Firestore.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Implementasi IDataRepository berbasis Firebase Firestore agar data tersinkronisasi
 * antar perangkat (Laptop, HP, dan deployment Vercel).
 */
export class CloudRepository implements IDataRepository {
  private actor: User | null = null;
  private db: Firestore = getFirestore(firebaseApp);
  private assetCache = new Map<string, string>();
  private seededPromise: Promise<void> | null = null;

  setActor(actor: User | null): void {
    this.actor = actor;
  }

  private colName(entity: EntityName): string {
    return `${COLLECTION_PREFIX}${entity}`;
  }

  private async fetchAll<K extends EntityName>(entity: K): Promise<EntityMap[K][]> {
    const snap = await withQuotaGuard(() => getDocs(collection(this.db, this.colName(entity))));
    const items = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as EntityMap[K]);
    if (entity === 'activity_logs') {
      items.sort((a, b) =>
        String((b as unknown as ActivityLog).created_at).localeCompare(
          String((a as unknown as ActivityLog).created_at)
        )
      );
    }
    return items;
  }

  private async commitOperations(ops: BatchOp[]): Promise<void> {
    for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
      const chunk = ops.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(this.db);
      for (const op of chunk) {
        const ref = doc(this.db, this.colName(op.entity), op.id);
        if (op.type === 'set') {
          batch.set(ref, stripUndefined(op.data));
        } else {
          batch.delete(ref);
        }
      }
      await withQuotaGuard(() => batch.commit());
    }
  }

  private buildSeedClasses(now: string): ClassRoom[] {
    return DEFAULT_CLASSES.map((cls) => ({
      ...cls,
      created_at: now,
      updated_at: now,
    }));
  }

  private buildInitialSubjects(now: string): Subject[] {
    return DEFAULT_SUBJECTS.map((s) => ({
      ...s,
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

  private async assertCanAccessClass(classId: string): Promise<void> {
    if (!this.actor) return;
    if (this.actor.role === 'SUPER_ADMIN' || this.actor.role === 'ADMIN_UNIT') return;
    const snap = await getDoc(doc(this.db, this.colName('classes'), classId));
    const cls = snap.exists() ? ({ ...snap.data(), id: snap.id } as ClassRoom) : undefined;
    if (!canUserAccessClass(this.actor, cls, classId)) {
      throw new Error('Akses ditolak: Anda tidak memiliki hak akses untuk kelas ini.');
    }
  }

  private assertUniqueInList<K extends EntityName>(
    entity: K,
    list: Array<Record<string, unknown>>,
    candidate: Partial<EntityMap[K]>,
    excludeId?: string
  ): void {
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

  private async assertUnique<K extends EntityName>(
    entity: K,
    candidate: Partial<EntityMap[K]>,
    excludeId?: string
  ): Promise<void> {
    const needsUniqueCheck =
      entity === 'students' ||
      entity === 'users' ||
      entity === 'qr_signers' ||
      entity === 'report_status_masters' ||
      entity === 'subject_grades' ||
      entity === 'student_report_records';
    if (!needsUniqueCheck) return;

    const list = (await this.fetchAll(entity)) as unknown as Array<Record<string, unknown>>;
    this.assertUniqueInList(entity, list, candidate, excludeId);
  }

  async ensureSeeded(): Promise<void> {
    if (this.seededPromise) {
      return this.seededPromise;
    }
    this.seededPromise = this.runEnsureSeeded().catch((err) => {
      this.seededPromise = null;
      throw err;
    });
    return this.seededPromise;
  }

  private async runEnsureSeeded(): Promise<void> {
    const now = new Date().toISOString();
    const seedMetaRef = doc(this.db, 'rapdig_meta', 'seed_state');
    const seedMetaSnap = await withQuotaGuard(() => getDoc(seedMetaRef));
    const seedMeta = seedMetaSnap.exists() ? (seedMetaSnap.data() as { seeded?: boolean; katabah_migrated?: boolean }) : null;

    if (seedMeta?.seeded && seedMeta?.katabah_migrated) {
      return;
    }

    const [
      institutions,
      classes,
      students,
      subjects,
      periods,
      examSettings,
      statusMasters,
      layoutSettings,
      appSettings,
      users,
    ] = await Promise.all([
      this.fetchAll('institutions'),
      this.fetchAll('classes'),
      this.fetchAll('students'),
      this.fetchAll('subjects'),
      this.fetchAll('academic_periods'),
      this.fetchAll('exam_settings'),
      this.fetchAll('report_status_masters'),
      this.fetchAll('layout_settings'),
      this.fetchAll('app_settings'),
      this.fetchAll('users'),
    ]);

    const ops: BatchOp[] = [];

    // Standardize code & label Kitabah/Kitaba -> Katabah jika masih ada di Firestore
    for (const es of examSettings) {
      let changed = false;
      const nextComponents = es.components.map((comp) => {
        if (comp.code === 'KITABAH' || /kitaba/i.test(comp.label)) {
          changed = true;
          return { ...comp, code: 'KATABAH', label: 'Katabah' };
        }
        return comp;
      });
      if (changed) {
        ops.push({
          type: 'set',
          entity: 'exam_settings',
          id: es.id,
          data: { ...es, components: nextComponents, updated_at: now } as unknown as Record<string, unknown>,
        });
      }
    }

    for (const st of statusMasters) {
      if (st.code === 'TAHAP_KITABAH' || /kitaba/i.test(st.title) || /kitaba/i.test(st.message_body)) {
        ops.push({
          type: 'set',
          entity: 'report_status_masters',
          id: st.id,
          data: {
            ...st,
            code: 'TAHAP_KATABAH',
            title: 'Masih Tahap Ujian Katabah',
            message_body: 'Santri yang bersangkutan masih dalam proses penyelesaian ujian tulis (Katabah).',
            action_instruction: 'Mohon menunggu hingga ujian Katabah selesai dan nilai direkap oleh pengurus Madin.',
            updated_at: now,
          } as unknown as Record<string, unknown>,
        });
      }
    }

    if (!seedMeta?.seeded) {
      if (institutions.length === 0) {
        const inst: Institution = {
          id: 'inst-whi-default',
          ...DEFAULT_INSTITUTION,
          created_at: now,
          updated_at: now,
        };
        ops.push({
          type: 'set',
          entity: 'institutions',
          id: inst.id,
          data: inst as unknown as Record<string, unknown>,
        });
      }

      let seedClasses = classes;
      if (classes.length === 0) {
        seedClasses = this.buildSeedClasses(now);
        for (const cls of seedClasses) {
          ops.push({
            type: 'set',
            entity: 'classes',
            id: cls.id,
            data: cls as unknown as Record<string, unknown>,
          });
        }
      }

      if (students.length === 0) {
        const initialStudents = this.buildInitialStudents(seedClasses, now);
        for (const st of initialStudents) {
          ops.push({
            type: 'set',
            entity: 'students',
            id: st.id,
            data: st as unknown as Record<string, unknown>,
          });
        }
      }

      if (subjects.length === 0) {
        const initialSubjects = this.buildInitialSubjects(now);
        for (const subj of initialSubjects) {
          ops.push({
            type: 'set',
            entity: 'subjects',
            id: subj.id,
            data: subj as unknown as Record<string, unknown>,
          });
        }
      }

      let activePeriod = periods.find((p) => p.is_active) ?? periods[0];
      if (periods.length === 0) {
        activePeriod = {
          id: 'period-2026-2027-s1',
          academic_year: '2026/2027',
          semester: '1',
          exam_title_label: 'UJIAN SEMESTER GANJIL',
          is_active: true,
          created_at: now,
          updated_at: now,
        };
        ops.push({
          type: 'set',
          entity: 'academic_periods',
          id: activePeriod.id,
          data: activePeriod as unknown as Record<string, unknown>,
        });
      }

      if (examSettings.length === 0 && activePeriod) {
        const examSetting: ExamSettings = {
          id: 'exam-setting-default',
          period_id: activePeriod.id,
          calculation_mode: 'AVERAGE',
          components: DEFAULT_EXAM_COMPONENTS,
          predicate_rules: DEFAULT_PREDICATE_RULES,
          created_at: now,
          updated_at: now,
        };
        ops.push({
          type: 'set',
          entity: 'exam_settings',
          id: examSetting.id,
          data: examSetting as unknown as Record<string, unknown>,
        });
      }

      if (statusMasters.length === 0) {
        for (const status of DEFAULT_REPORT_STATUSES) {
          const rec: ReportStatusMaster = {
            ...status,
            id: status.code,
            created_at: now,
            updated_at: now,
          };
          ops.push({
            type: 'set',
            entity: 'report_status_masters',
            id: rec.id,
            data: rec as unknown as Record<string, unknown>,
          });
        }
      }

      if (layoutSettings.length === 0) {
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
        ops.push({
          type: 'set',
          entity: 'layout_settings',
          id: layout.id,
          data: layout as unknown as Record<string, unknown>,
        });
      }

      if (appSettings.length === 0) {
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
        ops.push({
          type: 'set',
          entity: 'app_settings',
          id: defaultAppSetting.id,
          data: defaultAppSetting as unknown as Record<string, unknown>,
        });
      }

      if (users.length === 0) {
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
        ops.push({
          type: 'set',
          entity: 'users',
          id: superAdmin.id,
          data: superAdmin as unknown as Record<string, unknown>,
        });
      }
    }

    if (ops.length > 0) {
      await this.commitOperations(ops);
    }

    await withQuotaGuard(() =>
      setDoc(seedMetaRef, {
        seeded: true,
        katabah_migrated: true,
        seeded_at: seedMetaSnap.exists() ? (seedMetaSnap.data()?.seeded_at ?? now) : now,
        updated_at: now,
      })
    );
  }

  async get<K extends EntityName>(entity: K, id: string): Promise<EntityMap[K] | null> {
    const snap = await getDoc(doc(this.db, this.colName(entity), id));
    if (!snap.exists()) return null;
    const found = { ...snap.data(), id: snap.id } as EntityMap[K];

    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const cid = (found as unknown as { class_id?: string }).class_id;
      if (cid) await this.assertCanAccessClass(cid);
    }
    return found;
  }

  async list<K extends EntityName>(
    entity: K,
    filter?: ListFilter<EntityMap[K]>
  ): Promise<EntityMap[K][]> {
    let items = await this.fetchAll(entity);

    if (this.actor && this.actor.role !== 'SUPER_ADMIN' && this.actor.role !== 'ADMIN_UNIT') {
      const classes = await this.fetchAll('classes');
      const classMap = new Map(classes.map((c) => [c.id, c]));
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
        await this.assertCanAccessClass(filter.class_id);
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
    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const cid = (data as unknown as { class_id?: string }).class_id;
      if (cid) await this.assertCanAccessClass(cid);
    }

    const now = new Date().toISOString();
    const newId = data.id ?? generateUuid();
    const record = stripUndefined({
      ...data,
      id: newId,
      created_at: now,
      updated_at: now,
    }) as EntityMap[K];

    await this.assertUnique(entity, record);
    await withQuotaGuard(() =>
      setDoc(doc(this.db, this.colName(entity), newId), record as unknown as Record<string, unknown>)
    );
    return record;
  }

  async update<K extends EntityName>(
    entity: K,
    id: string,
    patch: Partial<EntityMap[K]>
  ): Promise<EntityMap[K]> {
    const ref = doc(this.db, this.colName(entity), id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error(`Data ${entity} dengan ID ${id} tidak ditemukan.`);
    }
    const existing = { ...snap.data(), id: snap.id } as EntityMap[K];

    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const prevCid = (existing as unknown as { class_id?: string }).class_id;
      const nextCid = (patch as unknown as { class_id?: string }).class_id;
      if (prevCid) await this.assertCanAccessClass(prevCid);
      if (nextCid) await this.assertCanAccessClass(nextCid);
    }

    const merged = stripUndefined({
      ...existing,
      ...patch,
      id: existing.id,
      updated_at: new Date().toISOString(),
    }) as EntityMap[K];

    await this.assertUnique(entity, merged, existing.id);
    await withQuotaGuard(() => setDoc(ref, merged as unknown as Record<string, unknown>));
    return merged;
  }

  async delete<K extends EntityName>(entity: K, id: string): Promise<void> {
    const ref = doc(this.db, this.colName(entity), id);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const existing = { ...snap.data(), id: snap.id } as EntityMap[K];

    if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
      const cid = (existing as unknown as { class_id?: string }).class_id;
      if (cid) await this.assertCanAccessClass(cid);
    }

    const ops: BatchOp[] = [];

    if (entity === 'classes') {
      const [studentsSnap, subjectsSnap, homeroomsSnap] = await withQuotaGuard(() =>
        Promise.all([
          getDocs(query(collection(this.db, this.colName('students')), where('class_id', '==', id))),
          getDocs(query(collection(this.db, this.colName('subjects')), where('class_id', '==', id))),
          getDocs(
            query(collection(this.db, this.colName('homeroom_teachers')), where('class_id', '==', id))
          ),
        ])
      );
      if (!studentsSnap.empty) {
        throw new Error('Kelas masih memiliki santri. Pindahkan atau hapus santri terlebih dahulu.');
      }
      for (const s of subjectsSnap.docs) {
        ops.push({ type: 'delete', entity: 'subjects', id: s.id });
      }
      for (const h of homeroomsSnap.docs) {
        ops.push({ type: 'delete', entity: 'homeroom_teachers', id: h.id });
      }
    }

    if (entity === 'students') {
      const [gradesSnap, recordsSnap] = await withQuotaGuard(() =>
        Promise.all([
          getDocs(
            query(collection(this.db, this.colName('subject_grades')), where('student_id', '==', id))
          ),
          getDocs(
            query(
              collection(this.db, this.colName('student_report_records')),
              where('student_id', '==', id)
            )
          ),
        ])
      );
      for (const g of gradesSnap.docs) {
        ops.push({ type: 'delete', entity: 'subject_grades', id: g.id });
      }
      for (const r of recordsSnap.docs) {
        ops.push({ type: 'delete', entity: 'student_report_records', id: r.id });
      }
    }

    if (entity === 'subjects') {
      const gradesSnap = await withQuotaGuard(() =>
        getDocs(
          query(collection(this.db, this.colName('subject_grades')), where('subject_id', '==', id))
        )
      );
      for (const g of gradesSnap.docs) {
        ops.push({ type: 'delete', entity: 'subject_grades', id: g.id });
      }
    }

    ops.push({ type: 'delete', entity, id });
    await this.commitOperations(ops);
  }

  async batchUpsert<K extends EntityName>(
    entity: K,
    items: Array<Partial<EntityMap[K]> & { id?: string }>,
    matchBy?: (existing: EntityMap[K], incoming: Partial<EntityMap[K]>) => boolean
  ): Promise<{ inserted: number; updated: number }> {
    const existingList = await this.fetchAll(entity);
    const workingList = [...existingList] as unknown as Array<Record<string, unknown>>;
    const ops: BatchOp[] = [];
    const now = new Date().toISOString();
    let inserted = 0;
    let updated = 0;

    for (const incoming of items) {
      if (CLASS_SCOPED_ENTITIES.includes(entity) && this.actor && this.actor.role !== 'SUPER_ADMIN') {
        const cid = (incoming as unknown as { class_id?: string }).class_id;
        if (cid) await this.assertCanAccessClass(cid);
      }

      const existingIdx = workingList.findIndex((ex) =>
        matchBy ? matchBy(ex as unknown as EntityMap[K], incoming) : incoming.id ? ex.id === incoming.id : false
      );

      if (existingIdx >= 0) {
        const existing = workingList[existingIdx] as unknown as EntityMap[K];
        const merged = stripUndefined({
          ...existing,
          ...incoming,
          id: existing.id,
          updated_at: now,
        }) as EntityMap[K];
        this.assertUniqueInList(entity, workingList, merged, existing.id);
        workingList[existingIdx] = merged as unknown as Record<string, unknown>;
        ops.push({
          type: 'set',
          entity,
          id: existing.id,
          data: merged as unknown as Record<string, unknown>,
        });
        updated += 1;
      } else {
        const newId = incoming.id ?? generateUuid();
        const created = stripUndefined({
          ...incoming,
          id: newId,
          created_at: now,
          updated_at: now,
        }) as EntityMap[K];
        this.assertUniqueInList(entity, workingList, created);
        workingList.push(created as unknown as Record<string, unknown>);
        ops.push({
          type: 'set',
          entity,
          id: newId,
          data: created as unknown as Record<string, unknown>,
        });
        inserted += 1;
      }
    }

    if (ops.length > 0) {
      await this.commitOperations(ops);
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
    const now = new Date().toISOString();
    const id = generateUuid();
    const log: ActivityLog = {
      id,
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
    await setDoc(doc(this.db, this.colName('activity_logs'), id), log as unknown as Record<string, unknown>);
  }

  async saveImageAsset(key: string, dataUrl: string): Promise<string> {
    this.assetCache.set(key, dataUrl);
    const CHUNK_SIZE = 500_000;
    const now = new Date().toISOString();

    // Hapus chunk lama jika sebelumnya tersimpan dalam banyak potongan
    const prevMeta = await getDoc(doc(this.db, ASSETS_COLLECTION, key));
    const prevChunks = Number(prevMeta.data()?.chunkCount ?? 0);

    if (dataUrl.length <= CHUNK_SIZE) {
      const batch = writeBatch(this.db);
      batch.set(doc(this.db, ASSETS_COLLECTION, key), {
        dataUrl,
        chunkCount: 0,
        updated_at: now,
      });
      for (let i = 0; i < prevChunks; i += 1) {
        batch.delete(doc(this.db, ASSETS_COLLECTION, `${key}__chunk_${i}`));
      }
      await withQuotaGuard(() => batch.commit());
      return key;
    }

    // Pecah ke beberapa dokumen <= 500 KB agar tidak melampaui batas 1 MiB per dokumen Firestore
    const chunks: string[] = [];
    for (let offset = 0; offset < dataUrl.length; offset += CHUNK_SIZE) {
      chunks.push(dataUrl.slice(offset, offset + CHUNK_SIZE));
    }

    const batch = writeBatch(this.db);
    batch.set(doc(this.db, ASSETS_COLLECTION, key), {
      dataUrl: null,
      chunkCount: chunks.length,
      updated_at: now,
    });
    chunks.forEach((part, idx) => {
      batch.set(doc(this.db, ASSETS_COLLECTION, `${key}__chunk_${idx}`), {
        index: idx,
        part,
      });
    });
    for (let i = chunks.length; i < prevChunks; i += 1) {
      batch.delete(doc(this.db, ASSETS_COLLECTION, `${key}__chunk_${i}`));
    }
    await withQuotaGuard(() => batch.commit());
    return key;
  }

  async getImageAsset(key: string): Promise<string | null> {
    const cached = this.assetCache.get(key);
    if (cached !== undefined) return cached;
    const snap = await getDoc(doc(this.db, ASSETS_COLLECTION, key));
    if (!snap.exists()) return null;

    const data = snap.data();
    const chunkCount = Number(data?.chunkCount ?? 0);
    let resolved: string | null = null;

    if (chunkCount > 0) {
      const chunkSnaps = await Promise.all(
        Array.from({ length: chunkCount }, (_, idx) =>
          getDoc(doc(this.db, ASSETS_COLLECTION, `${key}__chunk_${idx}`))
        )
      );
      const parts = chunkSnaps.map((s) => (s.exists() ? String(s.data()?.part ?? '') : ''));
      if (parts.every((p) => p.length > 0)) {
        resolved = parts.join('');
      }
    } else {
      resolved = (data?.dataUrl as string | undefined) ?? null;
    }

    if (resolved) {
      this.assetCache.set(key, resolved);
    }
    return resolved;
  }

  async deleteImageAsset(key: string): Promise<void> {
    this.assetCache.delete(key);
    const snap = await getDoc(doc(this.db, ASSETS_COLLECTION, key));
    const chunkCount = snap.exists() ? Number(snap.data()?.chunkCount ?? 0) : 0;
    const batch = writeBatch(this.db);
    batch.delete(doc(this.db, ASSETS_COLLECTION, key));
    for (let i = 0; i < chunkCount; i += 1) {
      batch.delete(doc(this.db, ASSETS_COLLECTION, `${key}__chunk_${i}`));
    }
    await batch.commit();
  }

  private getCategoryEntities(category: BackupCategory): EntityName[] {
    if (category === 'MASTER_DATA') return MASTER_DATA_ENTITIES;
    if (category === 'GRADES_AND_TARGETS') return GRADES_TARGET_ENTITIES;
    return SYSTEM_SETTINGS_ENTITIES;
  }

  async exportCategory(category: BackupCategory): Promise<Record<string, unknown[]>> {
    const entities = this.getCategoryEntities(category);
    const out: Record<string, unknown[]> = {};
    await Promise.all(
      entities.map(async (ent) => {
        out[ent] = await this.fetchAll(ent);
      })
    );
    return out;
  }

  async importCategory(category: BackupCategory, payload: Record<string, unknown[]>): Promise<void> {
    const entities = this.getCategoryEntities(category);
    const ops: BatchOp[] = [];

    for (const ent of entities) {
      if (!Array.isArray(payload[ent])) continue;
      const existing = await this.fetchAll(ent);
      for (const item of existing) {
        ops.push({ type: 'delete', entity: ent, id: item.id });
      }
      for (const raw of payload[ent]) {
        const rec = raw as Record<string, unknown>;
        const id = String(rec.id ?? generateUuid());
        ops.push({ type: 'set', entity: ent, id, data: { ...rec, id } });
      }
    }

    if (ops.length > 0) {
      await this.commitOperations(ops);
    }
  }

  async exportAllSnapshot(): Promise<string> {
    const data: Record<string, unknown[]> = {};
    await Promise.all(
      ALL_ENTITIES.map(async (ent) => {
        data[ent] = await this.fetchAll(ent);
      })
    );
    return JSON.stringify({
      version: DB_SCHEMA_VERSION,
      exported_at: new Date().toISOString(),
      data,
    });
  }

  async importAllSnapshot(snapshotJson: string): Promise<void> {
    const parsed = JSON.parse(snapshotJson) as { data?: Record<string, unknown[]> };
    if (!parsed || typeof parsed !== 'object' || !parsed.data) {
      throw new Error('Format snapshot restore point tidak valid.');
    }

    const ops: BatchOp[] = [];
    for (const ent of ALL_ENTITIES) {
      const incomingArr = parsed.data[ent];
      if (!Array.isArray(incomingArr)) continue;
      const existing = await this.fetchAll(ent);
      for (const item of existing) {
        ops.push({ type: 'delete', entity: ent, id: item.id });
      }
      for (const raw of incomingArr) {
        const rec = raw as Record<string, unknown>;
        const id = String(rec.id ?? generateUuid());
        ops.push({ type: 'set', entity: ent, id, data: { ...rec, id } });
      }
    }

    if (ops.length > 0) {
      await this.commitOperations(ops);
    }
  }

  async formatGradesOnly(): Promise<void> {
    const [grades, records, locks, approvals] = await Promise.all([
      this.fetchAll('subject_grades'),
      this.fetchAll('student_report_records'),
      this.fetchAll('grade_locks'),
      this.fetchAll('approval_requests'),
    ]);

    const ops: BatchOp[] = [];
    for (const g of grades) ops.push({ type: 'delete', entity: 'subject_grades', id: g.id });
    for (const r of records) ops.push({ type: 'delete', entity: 'student_report_records', id: r.id });
    for (const l of locks) ops.push({ type: 'delete', entity: 'grade_locks', id: l.id });
    for (const a of approvals) {
      if (a.request_type === 'UNLOCK_GRADE_EDIT') {
        ops.push({ type: 'delete', entity: 'approval_requests', id: a.id });
      }
    }

    if (ops.length > 0) {
      await this.commitOperations(ops);
    }
  }

  async resetAllExceptSuperAdmin(): Promise<void> {
    const ops: BatchOp[] = [];
    const allLists = await Promise.all(ALL_ENTITIES.map((ent) => this.fetchAll(ent)));
    ALL_ENTITIES.forEach((ent, idx) => {
      for (const item of allLists[idx]) {
        ops.push({ type: 'delete', entity: ent, id: item.id });
      }
    });

    const now = new Date().toISOString();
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

    ops.push({
      type: 'set',
      entity: 'users',
      id: superAdmin.id,
      data: superAdmin as unknown as Record<string, unknown>,
    });

    await this.commitOperations(ops);
    this.seededPromise = null;
  }
}
