import type { IDataRepository } from './IDataRepository';
import { LocalRepository } from './LocalRepository';
import { CloudRepository } from './CloudRepository';
import { getDbSwitchConfig, MysqlRepository } from './MysqlRepository';

const dbConfig = getDbSwitchConfig();

export const activeDatabaseMode = dbConfig.mode;

export const dataRepository: IDataRepository =
  dbConfig.mode === 'mysql' && dbConfig.mysqlApiUrl.trim()
    ? new MysqlRepository(dbConfig)
    : dbConfig.mode === 'cloud'
      ? new CloudRepository()
      : new LocalRepository();
