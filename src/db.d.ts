type BinCol = "uint8" | "int16_3";

interface CsvSchema {
  format: "csv";
}

interface BinSchema {
  format: "bin";
  cols: BinCol[];
}

type FileSchema = CsvSchema | BinSchema;

interface StorageDB {
  append(
    appId: string,
    namespace: string,
    row: number[],
    schema?: FileSchema,
  ): boolean;
}

declare const DB: StorageDB;
