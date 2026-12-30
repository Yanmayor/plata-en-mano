import "server-only";
import { nameByCuit } from "./data/autofill-example";
import { searchRol } from "./data/rol";

/**
 * Nombre de un CUIT. Sin la clave de ROL cargada, responde con los ejemplos. En la versión de
 * prueba publicada también: se entra sin contraseña y no puede quedar expuesta a consultas reales.
 */
export async function findName(cuit: string): Promise<string | null> {
  const { ROL_API_URL: url, ROL_API_KEY: key, ROL_API_HEADER: header } = process.env;
  if (!url || !key || process.env.DEMO_ACCESS === "si") return nameByCuit(cuit);
  return searchRol(cuit, { url, key, header: header || "X-API-Key" });
}
