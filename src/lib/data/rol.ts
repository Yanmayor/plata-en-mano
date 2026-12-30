import { normalizeCuit } from "../domain/validation";

export interface RolConfig {
  url: string;
  key: string;
  /** Encabezado donde viaja la clave. Con "Authorization" se manda como Bearer. */
  header: string;
}

type Found = { persona?: { nombre?: unknown; cuit?: unknown } };

/** Saca `persona.nombre` de la respuesta, venga sola o en una lista. Descarta a quien tenga otro CUIT. */
export function nameFromSearch(body: unknown, cuit: string): string | null {
  const inner = body && typeof body === "object" && "data" in body ? body.data : body;
  const people = (Array.isArray(inner) ? inner : [inner]) as (Found | null | undefined)[];
  const match = people.find((item) => {
    const person = item?.persona;
    if (typeof person?.nombre !== "string" || !person.nombre.trim()) return false;
    return person.cuit === undefined || person.cuit === null || normalizeCuit(String(person.cuit)) === cuit;
  });
  return match ? String(match.persona!.nombre).trim() : null;
}

/**
 * Nombre de un CUIT con la BÚSQUEDA de ROL, que es gratis. null: no figura. Si falla, lanza un error.
 * Acá nunca se pide un informe: `/informes/solicitar` se cobra y es solo para la evaluación.
 */
export async function searchRol(cuit: string, { url, key, header }: RolConfig, request: typeof fetch = fetch): Promise<string | null> {
  const target = new URL("/api/informes", url);
  target.searchParams.set("buscar", cuit);
  const response = await request(target, {
    method: "GET",
    headers: { accept: "application/json", [header]: header.toLowerCase() === "authorization" ? `Bearer ${key}` : key },
    cache: "no-store",
    // La clave no viaja a otra dirección.
    redirect: "error",
    signal: AbortSignal.timeout(6_000),
  });
  if (response.status === 404) return null;
  // Sin el CUIT ni la respuesta: son datos personales y esto queda en los registros.
  if (!response.ok) throw new Error(`ROL respondió ${response.status}`);
  return nameFromSearch(await response.json(), cuit);
}
