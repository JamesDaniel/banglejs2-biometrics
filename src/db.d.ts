interface StorageDB {
  hasStorageSpace(): boolean;
  append(
    appId: string,
    namespace: string,
    row: string | (string | number)[],
    maxFileBytes?: number,
    maxTotalBytes?: number,
  ): boolean;
  flush(
    appId?: string,
    namespace?: string,
    maxFileBytes?: number,
    maxTotalBytes?: number,
  ): boolean;
  close(appId?: string, namespace?: string): void;
}

declare const DB: StorageDB;
