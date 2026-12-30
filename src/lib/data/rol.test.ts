import { describe, expect, it, vi } from "vitest";
import { sameName } from "../domain/request-check";
import { nameFromSearch, searchRol } from "./rol";
import { exampleSearch } from "./rol-example";

const CUIT = "20990000787";
/** Con la forma del ejemplo de la guía de ROL. */
const FOUND = {
  resultado: [{ cuit: CUIT, nombre: "APELLIDO EJEMPLO 2", documento: "99000078", tipo: "F", domicilio: "CALLE FALSA 1" }],
  pagina: 1,
  paginas: 1,
  registros: 1,
  registros_por_pagina: 15,
};
const answer = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(body, { status }));

describe("búsqueda de ROL", () => {
  it("hace una sola consulta, a la búsqueda gratis y nunca al informe pago", async () => {
    const request = answer(FOUND);
    expect(await searchRol(CUIT, "clave-de-prueba", request)).toBe("APELLIDO EJEMPLO 2");
    expect(request).toHaveBeenCalledTimes(1);
    const [url, options] = request.mock.calls[0];
    expect(url).toBe(`https://informe.riesgoonline.com/api/informes?buscar=${CUIT}`);
    expect(options).toMatchObject({ method: "GET", headers: { authorization: "Bearer clave-de-prueba" } });
  });

  it("el mock responde con el mismo formato que ROL", () => {
    expect(Object.keys(exampleSearch("20993001113"))).toEqual(Object.keys(FOUND));
    expect(nameFromSearch(exampleSearch("20993001113"), "20993001113")).toBe("Martín Quiroga");
    expect(nameFromSearch(exampleSearch(CUIT), CUIT)).toBeNull();
  });

  it("descarta a quien tenga otro CUIT", () => {
    expect(nameFromSearch({ resultado: [{ cuit: "27993002459", nombre: "OTRA" }, { cuit: 20990000787, nombre: " EJEMPLO " }] }, CUIT)).toBe("EJEMPLO");
    expect(nameFromSearch({ resultado: [{ cuit: "27993002459", nombre: "OTRA" }, null] }, CUIT)).toBeNull();
  });

  it("distingue no encontrado de una falla", async () => {
    expect(await searchRol(CUIT, "x", answer({ resultado: [] }))).toBeNull();
    await expect(searchRol(CUIT, "x", answer({ error: "limite-superado" }))).rejects.toThrow("inesperado");
    await expect(searchRol(CUIT, "x", answer({}, 401))).rejects.toThrow("401");
  });

  it("ROL manda primero el apellido, y eso no cuenta como nombre distinto", () => {
    expect(sameName("Martín Quiroga", "QUIROGA MARTIN")).toBe(true);
    expect(sameName("Pedro Pérez", "QUIROGA MARTIN")).toBe(false);
  });
});
