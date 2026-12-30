import "server-only";
import { nameByCuit } from "./data/autofill-example";
import { searchRol } from "./data/rol";

/**
 * Nombre de un CUIT. Sin la clave de ROL cargada, responde con los ejemplos. En la versión de
 * prueba publicada también: se entra sin contraseña y no puede quedar expuesta a consultas reales.
 */
export async function findName(cuit: string): Promise<string | null> {
  const key = process.env.ROL_API_KEY;
  if (!key || process.env.DEMO_ACCESS === "si") return nameByCuit(cuit);
  return searchRol(cuit, key);
}
