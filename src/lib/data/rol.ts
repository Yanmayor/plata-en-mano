import { normalizeCuit } from "../domain/validation";

/** "Obtener listado de personas" en la guía de ROL: https://informe.riesgoonline.com/api/?version=2 */
const SEARCH_URL = "https://informe.riesgoonline.com/api/informes";

type Person = { cuit?: unknown; nombre?: unknown } | null;

/** De la búsqueda se usa solo el nombre: también trae domicilio y nacimiento, que no hacen falta. */
export function nameFromSearch(body: unknown, cuit: string): string | null {
  const people = body && typeof body === "object" && "resultado" in body ? body.resultado : null;
  // Un error no es lo mismo que "no figura".
  if (!Array.isArray(people)) throw new Error("ROL respondió algo inesperado");
  const match = (people as Person[]).find((person) => normalizeCuit(String(person?.cuit ?? "")) === cuit);
  return typeof match?.nombre === "string" ? match.nombre.trim() || null : null;
}

/**
 * Nombre de un CUIT con la BÚSQUEDA de ROL, que es gratis. null: no figura. Si falla, lanza un error.
 * Acá nunca se pide un informe: `/informes/solicitar` se cobra y es solo para la evaluación.
 */
export async function searchRol(cuit: string, key: string, request: typeof fetch = fetch): Promise<string | null> {
  const response = await request(`${SEARCH_URL}?${new URLSearchParams({ buscar: cuit })}`, {
    method: "GET",
    headers: { accept: "application/json", authorization: `Bearer ${key}` },
    cache: "no-store",
    // La clave no viaja a otra dirección.
    redirect: "error",
    signal: AbortSignal.timeout(6_000),
  });
  // Sin el CUIT ni la respuesta: son datos personales y esto queda en los registros.
  if (!response.ok) throw new Error(`ROL respondió ${response.status}`);
  return nameFromSearch(await response.json(), cuit);
}
