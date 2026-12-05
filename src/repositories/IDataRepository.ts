import type { BackupCategory, EntityMap, EntityName, User } from '../types';

export interface ActiveActorContext {
  user: User | null;
}

export interface ListFilter<T> {
  period_id?: string;
  class_id?: string;
  predicate?: (item: T) => boolean;
}

export interface IDataRepository {
  setActor(actor: User | null): void;
  ensureSeeded(): Promise<void>;

  get<K extends EntityName>(entity: K, id: string): Promise<EntityMap[K] | null>;
  list<K extends EntityName>(entity: K, filter?: ListFilter<EntityMap[K]>): Promise<EntityMap[K][]>;
  create<K extends EntityName>(
    entity: K,
    data: Omit<EntityMap[K], 'id' | 'created_at' | 'updated_at'> & { id?: string }
  ): Promise<EntityMap[K]>;
  update<K extends EntityName>(
    entity: K,
    id: string,
    patch: Partial<EntityMap[K]>
  ): Promise<EntityMap[K]>;
  delete<K extends EntityName>(entity: K, id: string): Promise<void>;

  batchUpsert<K extends EntityName>(
    entity: K,
    items: Array<Partial<EntityMap[K]> & { id?: string }>,
    matchBy?: (existing: EntityMap[K], incoming: Partial<EntityMap[K]>) => boolean
  ): Promise<{ inserted: number; updated: number }>;

  getByPeriodAndClass<K extends 'subject_grades' | 'student_report_records' | 'homeroom_teachers'>(
    entity: K,
    periodId: string,
    classId: string
  ): Promise<EntityMap[K][]>;

  logActivity(
    actionType: string,
    description: string,
    overrideActor?: { user_id: string | null; actor_name: string },
    securityMeta?: {
      security_location?: EntityMap['activity_logs']['security_location'];
      security_photo_data_url?: string | null;
      public_nis?: string | null;
      public_student_name?: string | null;
      public_class_name?: string | null;
    }
  ): Promise<void>;

  // Asset storage (IndexedDB di Fase 1, Cloud Storage di Fase 2/3)
  saveImageAsset(key: string, dataUrl: string): Promise<string>;
  getImageAsset(key: string): Promise<string | null>;
  deleteImageAsset(key: string): Promise<void>;

  // Backup & Restore JSON per kategori
  exportCategory(category: BackupCategory): Promise<Record<string, unknown[]>>;
  importCategory(category: BackupCategory, payload: Record<string, unknown[]>): Promise<void>;

  // Snapshot & Format Database
  exportAllSnapshot(): Promise<string>;
  importAllSnapshot(snapshotJson: string): Promise<void>;
  formatGradesOnly(): Promise<void>;
  resetAllExceptSuperAdmin(): Promise<void>;
}
