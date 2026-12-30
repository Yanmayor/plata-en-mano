import "server-only";
import { nameFromSearch, searchRol } from "./data/rol";
import { exampleSearch } from "./data/rol-example";

/**
 * Nombre de un CUIT. Este es el único lugar que decide de dónde sale: con ROL_API_KEY cargada,
 * de ROL; sin ella, del mock. La versión de prueba publicada usa siempre el mock: se entra sin
 * contraseña y no puede quedar expuesta a consultas reales.
 */
export async function findName(cuit: string): Promise<string | null> {
  const key = process.env.ROL_API_KEY;
  if (!key || process.env.DEMO_ACCESS === "si") return nameFromSearch(exampleSearch(cuit), cuit);
  return searchRol(cuit, key);
}
