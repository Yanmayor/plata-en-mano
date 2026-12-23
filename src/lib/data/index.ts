import { createMemorySource } from "./memory-source";
import type { DataSource } from "./source";

let source: DataSource | null = null;

/** Único lugar que decide de dónde salen los datos. */
export function getDataSource(): DataSource {
  source ??= createMemorySource(new Date());
  return source;
}
