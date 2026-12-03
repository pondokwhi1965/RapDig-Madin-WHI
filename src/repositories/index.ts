import type { IDataRepository } from './IDataRepository';
import { LocalRepository } from './LocalRepository';
import { CloudRepository } from './CloudRepository';

// Pemilihan adapter repository via konfigurasi env (default Fase 1: 'local')
const adapterMode = import.meta.env.VITE_DATA_ADAPTER ?? 'local';

export const dataRepository: IDataRepository =
  adapterMode === 'cloud' ? new CloudRepository() : new LocalRepository();
