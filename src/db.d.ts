interface StorageDB {
  append(
    appId: string,
    namespace: string,
    row: (string | number)[],
  ): boolean;
}

declare const DB: StorageDB;
