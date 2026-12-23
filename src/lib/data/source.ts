import type {
  BureauReport,
  Dealer,
  Operation,
  OperationDocument,
  OperationEvent,
  Settings,
  User,
} from "../domain/types";

/**
 * Contrato de datos de la plataforma.
 *
 * Hoy lo cumple `memory-source.ts`. Para pasar a Supabase se escribe otra
 * implementación con esta misma forma (cada colección es una tabla y
 * `files` es Storage) y se cambia una sola línea en `data/index.ts`.
 */
export interface Collection<T extends { id: string }> {
  list(): Promise<T[]>;
  get(id: string): Promise<T | null>;
  create(row: Omit<T, "id">): Promise<T>;
  update(id: string, patch: Partial<Omit<T, "id">>): Promise<T>;
  remove(id: string): Promise<void>;
}

export interface StoredFile {
  name: string;
  size: number;
  url: string;
}

export interface DataSource {
  users: Collection<User>;
  dealers: Collection<Dealer>;
  operations: Collection<Operation>;
  documents: Collection<OperationDocument>;
  events: Collection<OperationEvent>;
  settings: Collection<Settings>;
  files: {
    upload(file: File): Promise<StoredFile>;
    remove(url: string): Promise<void>;
  };
  bureau: { getByCuit(cuit: string): Promise<BureauReport> };
}

export const SETTINGS_ID = "general";
