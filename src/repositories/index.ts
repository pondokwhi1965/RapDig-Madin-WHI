import type { IDataRepository } from './IDataRepository';
import { LocalRepository } from './LocalRepository';
import { CloudRepository } from './CloudRepository';

// Pemilihan adapter repository via konfigurasi env (default: 'cloud' / Firebase Firestore)
const adapterMode = import.meta.env.VITE_DATA_ADAPTER ?? 'cloud';

export const dataRepository: IDataRepository =
  adapterMode === 'cloud' ? new CloudRepository() : new LocalRepository();
