import type {
  BackupCategory,
  EntityMap,
  EntityName,
  User,
} from '../types';
import type { IDataRepository, ListFilter } from './IDataRepository';

export type DatabaseBackendMode = 'cloud' | 'local' | 'mysql';

export interface DatabaseSwitchConfig {
  mode: DatabaseBackendMode;
  mysqlApiUrl: string;
  mysqlApiKey: string;
  mysqlDatabase: string;
}

export const DB_CONFIG_STORAGE_KEY = 'rapdig_db_config_v1';

export function getDbSwitchConfig(): DatabaseSwitchConfig {
  const fallback: DatabaseSwitchConfig = {
    mode: (import.meta.env.VITE_DATA_ADAPTER as DatabaseBackendMode) || 'cloud',
    mysqlApiUrl: '',
    mysqlApiKey: '',
    mysqlDatabase: 'rapdig_whi',
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(DB_CONFIG_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DatabaseSwitchConfig>;
    return {
      mode: parsed.mode === 'mysql' || parsed.mode === 'local' || parsed.mode === 'cloud'
        ? parsed.mode
        : fallback.mode,
      mysqlApiUrl: typeof parsed.mysqlApiUrl === 'string' ? parsed.mysqlApiUrl : '',
      mysqlApiKey: typeof parsed.mysqlApiKey === 'string' ? parsed.mysqlApiKey : '',
      mysqlDatabase: typeof parsed.mysqlDatabase === 'string' && parsed.mysqlDatabase.trim()
        ? parsed.mysqlDatabase
        : 'rapdig_whi',
    };
  } catch {
    return fallback;
  }
}

export function saveDbSwitchConfig(cfg: DatabaseSwitchConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(DB_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
}

export async function testMysqlConnection(
  cfg: DatabaseSwitchConfig
): Promise<{ ok: boolean; message: string }> {
  const baseUrl = cfg.mysqlApiUrl.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return { ok: false, message: 'URL Endpoint API MySQL wajib diisi.' };
  }
  try {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: {
        ...(cfg.mysqlApiKey.trim()
          ? { Authorization: `Bearer ${cfg.mysqlApiKey.trim()}` }
          : {}),
        ...(cfg.mysqlDatabase.trim()
          ? { 'X-Database-Name': cfg.mysqlDatabase.trim() }
          : {}),
      },
    });
    if (!res.ok) {
      return { ok: false, message: `Server merespons status HTTP ${res.status}.` };
    }
    return { ok: true, message: 'Koneksi ke endpoint MySQL berhasil terhubung.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menghubungi server MySQL.',
    };
  }
}

/**
 * Repository adapter connecting to a MySQL backend over an HTTP+JSON REST bridge.
 */
export class MysqlRepository implements IDataRepository {
  private actor: User | null = null;
  private config: DatabaseSwitchConfig;

  constructor(config?: DatabaseSwitchConfig) {
    this.config = config ?? getDbSwitchConfig();
  }

  private get baseUrl(): string {
    return this.config.mysqlApiUrl.trim().replace(/\/+$/, '');
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    if (!this.baseUrl) {
      throw new Error('URL Endpoint API MySQL belum dikonfigurasi.');
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(this.config.mysqlApiKey.trim()
        ? { Authorization: `Bearer ${this.config.mysqlApiKey.trim()}` }
        : {}),
      ...(this.config.mysqlDatabase.trim()
        ? { 'X-Database-Name': this.config.mysqlDatabase.trim() }
        : {}),
      ...((init?.headers as Record<string, string>) ?? {}),
    };

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(errText || `MySQL API error HTTP ${res.status}`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  setActor(user: User | null): void {
    this.actor = user;
  }

  async ensureSeeded(): Promise<void> {
    await this.request<void>('/ensure-seeded', { method: 'POST' });
  }

  async list<K extends EntityName>(
    entity: K,
    filter?: ListFilter<EntityMap[K]>
  ): Promise<EntityMap[K][]> {
    const all = await this.request<EntityMap[K][]>(`/entities/${entity}`);
    if (!filter) return all;
    return all.filter((item) => {
      const rec = item as unknown as Record<string, unknown>;
      if (filter.period_id && rec.period_id !== filter.period_id) return false;
      if (filter.class_id && rec.class_id !== filter.class_id) return false;
      if (filter.predicate && !filter.predicate(item)) return false;
      return true;
    });
  }

  async getByPeriodAndClass<
    K extends 'subject_grades' | 'student_report_records' | 'homeroom_teachers',
  >(entity: K, periodId: string, classId: string): Promise<EntityMap[K][]> {
    return this.list(entity, { period_id: periodId, class_id: classId });
  }

  async get<K extends EntityName>(entity: K, id: string): Promise<EntityMap[K] | null> {
    try {
      return await this.request<EntityMap[K] | null>(`/entities/${entity}/${encodeURIComponent(id)}`);
    } catch {
      return null;
    }
  }

  async create<K extends EntityName>(
    entity: K,
    data: Omit<EntityMap[K], 'id' | 'created_at' | 'updated_at'> & { id?: string }
  ): Promise<EntityMap[K]> {
    return this.request<EntityMap[K]>(`/entities/${entity}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async update<K extends EntityName>(
    entity: K,
    id: string,
    patch: Partial<EntityMap[K]>
  ): Promise<EntityMap[K]> {
    return this.request<EntityMap[K]>(`/entities/${entity}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  async delete<K extends EntityName>(entity: K, id: string): Promise<void> {
    await this.request<void>(`/entities/${entity}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async batchUpsert<K extends EntityName>(
    entity: K,
    items: Array<Partial<EntityMap[K]>>,
    _matchKey?: (existing: EntityMap[K], incoming: Partial<EntityMap[K]>) => boolean
  ): Promise<{ inserted: number; updated: number }> {
    return this.request<{ inserted: number; updated: number }>(
      `/entities/${entity}/batch-upsert`,
      {
        method: 'POST',
        body: JSON.stringify({ items }),
      }
    );
  }

  async saveImageAsset(key: string, dataUrl: string): Promise<string> {
    await this.request<void>(`/assets/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ dataUrl }),
    });
    return key;
  }

  async getImageAsset(key: string): Promise<string | null> {
    try {
      const res = await this.request<{ dataUrl: string | null }>(
        `/assets/${encodeURIComponent(key)}`
      );
      return res.dataUrl ?? null;
    } catch {
      return null;
    }
  }

  async deleteImageAsset(key: string): Promise<void> {
    await this.request<void>(`/assets/${encodeURIComponent(key)}`, {
      method: 'DELETE',
    });
  }

  async logActivity(
    actionType: string,
    description: string,
    overrideActor?: { user_id: string | null; actor_name: string },
    securityMeta?: {
      security_location?: { lat: number; lng: number; accuracy?: number; label?: string } | null;
      security_photo_data_url?: string | null;
      public_nis?: string | null;
      public_student_name?: string | null;
      public_class_name?: string | null;
    }
  ): Promise<void> {
    await this.request<void>('/logs', {
      method: 'POST',
      body: JSON.stringify({
        action_type: actionType,
        description,
        user_id: overrideActor?.user_id ?? this.actor?.id ?? null,
        actor_name: overrideActor?.actor_name ?? this.actor?.full_name ?? 'SYSTEM',
        ...(securityMeta?.security_location ? { security_location: securityMeta.security_location } : {}),
        ...(securityMeta?.security_photo_data_url
          ? { security_photo_data_url: securityMeta.security_photo_data_url }
          : {}),
        ...(securityMeta?.public_nis ? { public_nis: securityMeta.public_nis } : {}),
        ...(securityMeta?.public_student_name ? { public_student_name: securityMeta.public_student_name } : {}),
        ...(securityMeta?.public_class_name ? { public_class_name: securityMeta.public_class_name } : {}),
      }),
    });
  }

  async exportCategory(category: BackupCategory): Promise<Record<string, unknown[]>> {
    return this.request<Record<string, unknown[]>>(
      `/backup?category=${encodeURIComponent(category)}`
    );
  }

  async importCategory(
    category: BackupCategory,
    payload: Record<string, unknown[]>
  ): Promise<void> {
    await this.request<void>('/restore', {
      method: 'POST',
      body: JSON.stringify({ category, payload }),
    });
  }

  async exportAllSnapshot(): Promise<string> {
    const res = await this.request<unknown>('/snapshot');
    return typeof res === 'string' ? res : JSON.stringify(res);
  }

  async importAllSnapshot(snapshotJson: string): Promise<void> {
    await this.request<void>('/snapshot', {
      method: 'POST',
      body: JSON.stringify({ snapshotJson }),
    });
  }

  async formatGradesOnly(): Promise<void> {
    await this.request<void>('/reset', {
      method: 'POST',
      body: JSON.stringify({ mode: 'GRADES_ONLY' }),
    });
  }

  async resetAllExceptSuperAdmin(): Promise<void> {
    await this.request<void>('/reset', {
      method: 'POST',
      body: JSON.stringify({ mode: 'FULL_RESET' }),
    });
  }
}
