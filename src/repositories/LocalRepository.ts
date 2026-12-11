import {
  DB_SCHEMA_VERSION,
  DB_STORAGE_KEY,
  DEFAULT_IDENTITY_FIELDS_CONFIG,
  IDB_NAME,
  IDB_STORE_NAME,
} from '../constants';
import type {
  AcademicPeriod,
  ActivityLog,
  BackupCategory,
  ClassRoom,
  EntityMap,
  EntityName,
  QrSigner,
  ReportStatusMaster,
  Student,
  StudentReportRecord,
  SubjectGrade,
  User,
} from '../types';
import { generateUuid, hashPassword } from '../utils/crypto';
import { hasFilledSubjectGrade } from '../utils/gradeCalculator';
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

  private migrateDb(oldDb: LocalDbSchema): LocalDbSchema {
    const empty = createEmptyDb();
    const now = new Date().toISOString();
    const migratedData: LocalDbSchema['data'] = {
      ...empty.data,
      ...(oldDb.data ?? {}),
    };

    if (!oldDb.version || oldDb.version < 2) {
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
      db.seeded = true;
      this.writeDb(db);
      return;
    }

    if (!db.seeded) {
      db.seeded = true;
      this.writeDb(db);
    }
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

    // Integritas referensial: cegah hapus jika data terikat masih terisi
    if (entity === 'classes') {
      const hasStudents = db.data.students.some((st) => st.class_id === id);
      if (hasStudents) {
        throw new Error('Kelas masih memiliki santri. Pindahkan atau hapus santri terlebih dahulu.');
      }
      const classSubjectIds = new Set(
        db.data.subjects.filter((s) => s.class_id === id).map((s) => s.id)
      );
      if (
        db.data.subject_grades.some(
          (g) => classSubjectIds.has(g.subject_id) && hasFilledSubjectGrade(g)
        )
      ) {
        throw new Error(
          'Kelas masih memiliki mata pelajaran yang sudah terisi nilai. Kosongkan nilai mapel pada kelas ini terlebih dahulu sebelum menghapus kelas.'
        );
      }
      db.data.subject_grades = db.data.subject_grades.filter(
        (g) => !classSubjectIds.has(g.subject_id)
      );
      db.data.subjects = db.data.subjects.filter((s) => s.class_id !== id);
      db.data.homeroom_teachers = db.data.homeroom_teachers.filter((h) => h.class_id !== id);
    }

    if (entity === 'students') {
      db.data.subject_grades = db.data.subject_grades.filter((g) => g.student_id !== id);
      db.data.student_report_records = db.data.student_report_records.filter(
        (r) => r.student_id !== id
      );
    }

    if (entity === 'subjects') {
      const filledGrades = db.data.subject_grades.filter(
        (g) => g.subject_id === id && hasFilledSubjectGrade(g)
      );
      if (filledGrades.length > 0) {
        const studentMap = new Map(db.data.students.map((st) => [st.id, st.full_name]));
        const names = Array.from(
          new Set(
            filledGrades.map((g) => studentMap.get(g.student_id) ?? 'Santri (sudah dihapus/pindah)')
          )
        );
        const preview = names.slice(0, 3).join(', ');
        const extra = names.length > 3 ? ` dan ${names.length - 3} santri lainnya` : '';
        throw new Error(
          `Mata pelajaran ini masih memiliki nilai yang terisi untuk ${names.length} santri (${preview}${extra}). Hapus atau kosongkan nilainya terlebih dahulu hingga kosong ("-") sebelum menghapus mata pelajaran.`
        );
      }
      db.data.subject_grades = db.data.subject_grades.filter((g) => g.subject_id !== id);
    }

    if (entity === 'academic_periods') {
      if ((existing as AcademicPeriod).is_active) {
        throw new Error('Periode yang sedang aktif tidak dapat dihapus.');
      }
      const hasFilledGrades = db.data.subject_grades.some(
        (g) => g.period_id === id && hasFilledSubjectGrade(g)
      );
      const hasReportRecords = db.data.student_report_records.some((r) => r.period_id === id);
      if (hasFilledGrades || hasReportRecords) {
        throw new Error(
          'Periode ini masih memiliki data nilai atau catatan rapor. Kosongkan atau arsipkan terlebih dahulu sebelum menghapus periode.'
        );
      }
      db.data.subject_grades = db.data.subject_grades.filter((g) => g.period_id !== id);
      db.data.exam_settings = db.data.exam_settings.filter((e) => e.period_id !== id);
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
