import { normalizeCuit } from "../domain/validation";
import type { BureauReport } from "../domain/types";
import { bureauSeed, createSeed } from "./seed";
import type { Collection, DataSource } from "./source";

function memoryCollection<T extends { id: string }>(seed: T[]): Collection<T> {
  const rows = new Map(seed.map((row) => [row.id, structuredClone(row)]));
  return {
    list: async () => structuredClone([...rows.values()]),
    get: async (id) => structuredClone(rows.get(id) ?? null),
    create: async (input) => {
      const row = structuredClone({ ...input, id: crypto.randomUUID() }) as unknown as T;
      rows.set(row.id, row);
      return structuredClone(row);
    },
    update: async (id, patch) => {
      const current = rows.get(id);
      if (!current) throw new Error(`No existe el registro ${id}`);
      const next = { ...current, ...structuredClone(patch) };
      rows.set(id, next);
      return structuredClone(next);
    },
    remove: async (id) => void rows.delete(id),
  };
}

/** Informe inventado pero estable: el mismo CUIT siempre devuelve lo mismo. */
function simulatedReport(cuit: string): BureauReport {
  const n = [...cuit].reduce((acc, d) => (acc * 31 + Number(d)) % 9973, 7);
  if (n % 5 === 0) return { cuit, worstSituation: 0, debts: [], history: Array(12).fill(0) };
  const situation = n % 7 === 0 ? 2 : 1;
  return {
    cuit,
    worstSituation: situation,
    debts: [
      {
        entity: "Banco de ejemplo",
        situation,
        amount: 350_000 + (n % 40) * 45_000,
        daysLate: situation === 2 ? 42 : 0,
      },
    ],
    history: Array.from({ length: 12 }, (_, i) => (i > 9 ? situation : 1)),
  };
}

export function createMemorySource(now: Date): DataSource {
  const seed = createSeed(now);
  return {
    users: memoryCollection(seed.users),
    dealers: memoryCollection(seed.dealers),
    operations: memoryCollection(seed.operations),
    documents: memoryCollection(seed.documents),
    events: memoryCollection(seed.events),
    settings: memoryCollection([seed.settings]),
    files: {
      upload: async (file) => ({
        name: file.name,
        size: file.size,
        url: URL.createObjectURL(file),
      }),
      remove: async (url) => URL.revokeObjectURL(url),
    },
    bureau: {
      getByCuit: async (value) => {
        const cuit = normalizeCuit(value);
        return structuredClone(bureauSeed[cuit]) ?? simulatedReport(cuit);
      },
    },
  };
}
