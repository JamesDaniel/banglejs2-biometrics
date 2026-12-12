interface StorageDB {
  hasStorageSpace(): boolean;
  append(
    appId: string,
    namespace: string,
    row: string | (string | number)[],
    intervalSec?: number,
  ): boolean;
  flush(appId?: string, namespace?: string): boolean;
  close(appId?: string, namespace?: string): void;
}

declare const DB: StorageDB;
