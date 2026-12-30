import type {
  BureauReport,
  Dealer,
  DealerRates,
  Operation,
  OperationDocument,
  OperationEvent,
  Settings,
  User,
} from "../domain/types";

/**
 * Contrato de datos de la plataforma. Lo cumplen `supabase-source.ts`, que usa
 * la aplicación, y `memory-source.ts`, que usan las pruebas.
 */
export interface Collection<T extends { id: string }> {
  list(): Promise<T[]>;
  get(id: string): Promise<T | null>;
  create(row: Omit<T, "id">): Promise<T>;
  update(id: string, patch: Partial<Omit<T, "id">>): Promise<T>;
  /** Cambia la fila solo si sigue como se la leyó. Devuelve si la cambió: evita que dos personas se pisen. */
  updateIf(id: string, current: Partial<T>, patch: Partial<Omit<T, "id">>): Promise<boolean>;
  remove(id: string): Promise<void>;
}

/** Archivo que el navegador ya subió. `path` es su lugar en Storage. */
export interface Upload {
  name: string;
  size: number;
  type: string;
  path: string;
}

export interface DataSource {
  users: Collection<User>;
  dealers: Collection<Dealer>;
  dealerRates: Collection<DealerRates>;
  operations: Collection<Operation>;
  documents: Collection<OperationDocument>;
  events: Collection<OperationEvent>;
  settings: Collection<Settings>;
  files: {
    /** Comprueba que el archivo exista y sea de quien lo carga. Devuelve sus datos reales. */
    confirm(upload: Upload): Promise<Upload>;
    remove(path: string): Promise<void>;
  };
  /** Acceso con email y contraseña de cada usuario. */
  accounts: {
    /** Actualiza el acceso. Si no tiene y viene una contraseña, lo crea. */
    save(userId: string, access: { email: string; password?: string }): Promise<void>;
    remove(userId: string): Promise<void>;
  };
  bureau: { getByCuit(cuit: string): Promise<BureauReport> };
}

export const SETTINGS_ID = "general";
