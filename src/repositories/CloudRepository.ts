import type { BackupCategory, EntityMap, EntityName, User } from '../types';
import type { IDataRepository, ListFilter } from './IDataRepository';

const NOT_ENABLED_MSG =
  'CloudRepository (Fase 2 Firebase Firestore / Fase 3 MySQL API) belum diaktifkan. Gunakan LocalRepository untuk Fase 1 Standalone.';

export class CloudRepository implements IDataRepository {
  setActor(_actor: User | null): void {
    // no-op stub
  }
  async ensureSeeded(): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async get<K extends EntityName>(_entity: K, _id: string): Promise<EntityMap[K] | null> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async list<K extends EntityName>(_entity: K, _filter?: ListFilter<EntityMap[K]>): Promise<EntityMap[K][]> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async create<K extends EntityName>(
    _entity: K,
    _data: Omit<EntityMap[K], 'id' | 'created_at' | 'updated_at'> & { id?: string }
  ): Promise<EntityMap[K]> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async update<K extends EntityName>(_entity: K, _id: string, _patch: Partial<EntityMap[K]>): Promise<EntityMap[K]> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async delete<K extends EntityName>(_entity: K, _id: string): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async batchUpsert<K extends EntityName>(
    _entity: K,
    _items: Array<Partial<EntityMap[K]> & { id?: string }>
  ): Promise<{ inserted: number; updated: number }> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async getByPeriodAndClass<K extends 'subject_grades' | 'student_report_records' | 'homeroom_teachers'>(
    _entity: K,
    _periodId: string,
    _classId: string
  ): Promise<EntityMap[K][]> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async logActivity(_actionType: string, _description: string): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async saveImageAsset(_key: string, _dataUrl: string): Promise<string> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async getImageAsset(_key: string): Promise<string | null> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async deleteImageAsset(_key: string): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async exportCategory(_category: BackupCategory): Promise<Record<string, unknown[]>> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async importCategory(_category: BackupCategory, _payload: Record<string, unknown[]>): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async exportAllSnapshot(): Promise<string> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async importAllSnapshot(_snapshotJson: string): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async formatGradesOnly(): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
  async resetAllExceptSuperAdmin(): Promise<void> {
    throw new Error(NOT_ENABLED_MSG);
  }
}
