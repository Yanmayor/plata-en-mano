import { simulatedBureau } from "./bureau";
import { createSeed } from "./seed";
import type { DealerRates } from "../domain/types";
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
    updateIf: async (id, expected, patch) => {
      const current = rows.get(id);
      if (!current || (Object.keys(expected) as (keyof T)[]).some((key) => current[key] !== expected[key])) return false;
      rows.set(id, { ...current, ...structuredClone(patch) });
      return true;
    },
    remove: async (id) => void rows.delete(id),
  };
}

export function createMemorySource(now: Date): DataSource {
  const seed = createSeed(now);
  return {
    users: memoryCollection(seed.users),
    dealers: memoryCollection(seed.dealers),
    dealerRates: memoryCollection<DealerRates>([]),
    operations: memoryCollection(seed.operations),
    documents: memoryCollection(seed.documents),
    events: memoryCollection(seed.events),
    settings: memoryCollection([seed.settings]),
    files: {
      confirm: async (upload) => upload,
      remove: async () => {},
    },
    accounts: { save: async () => {}, remove: async () => {} },
    bureau: simulatedBureau,
  };
}
