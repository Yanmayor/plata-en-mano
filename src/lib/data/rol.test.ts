import { describe, expect, it, vi } from "vitest";
import { nameFromSearch, searchRol } from "./rol";

const CUIT = "20993001113";
const CONFIG = { url: "https://rol.example", key: "clave-de-prueba", header: "X-API-Key" };
const answer = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(body, { status }));

describe("búsqueda de ROL", () => {
  it("hace una sola consulta, a la búsqueda gratis y nunca al informe pago", async () => {
    const request = answer({ persona: { nombre: "Martín Quiroga" } });
    expect(await searchRol(CUIT, CONFIG, request)).toBe("Martín Quiroga");
    expect(request).toHaveBeenCalledTimes(1);
    const [url, options] = request.mock.calls[0];
    expect(String(url)).toBe(`https://rol.example/api/informes?buscar=${CUIT}`);
    expect(options).toMatchObject({ method: "GET", headers: { "X-API-Key": "clave-de-prueba" } });
  });

  it("puede mandar la clave como Bearer", async () => {
    const request = answer({});
    await searchRol(CUIT, { ...CONFIG, header: "Authorization" }, request);
    expect(request.mock.calls[0][1]).toMatchObject({ headers: { Authorization: "Bearer clave-de-prueba" } });
  });

  it("lee el nombre solo o en lista, y descarta otro CUIT", () => {
    expect(nameFromSearch([{ persona: { nombre: "Otra", cuit: "27-99300245-9" } }, { persona: { nombre: " Martín ", cuit: "20-99300111-3" } }], CUIT)).toBe("Martín");
    expect(nameFromSearch({ data: [{ persona: { nombre: "Martín", cuit: 20993001113 } }] }, CUIT)).toBe("Martín");
    for (const body of [null, [], {}, { data: [] }, { persona: {} }, { persona: { nombre: " " } }, "x"]) expect(nameFromSearch(body, CUIT)).toBeNull();
  });

  it("distingue no encontrado de una falla", async () => {
    expect(await searchRol(CUIT, CONFIG, answer({}, 404))).toBeNull();
    await expect(searchRol(CUIT, CONFIG, answer({}, 401))).rejects.toThrow("401");
  });
});
