import { normalizeCuit } from "../domain/validation";
import { nameByCuit } from "./autofill-example";

/** Mock de la búsqueda de ROL: personas inventadas, con el mismo formato que la respuesta real. No sale a internet. */
export function exampleSearch(cuit: string) {
  const nombre = nameByCuit(cuit);
  const resultado = nombre ? [{ cuit: normalizeCuit(cuit), nombre }] : [];
  return { resultado, pagina: 1, paginas: 1, registros: resultado.length, registros_por_pagina: 15 };
}
