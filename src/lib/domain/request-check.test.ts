import { describe, expect, it } from "vitest";
import { requestErrors, sameName, sameVehicle, type RequestDraft } from "./request-check";

const NOW = new Date("2026-12-23T12:00:00");
const OK: RequestDraft = {
  brand: "Toyota", model: "Hilux", year: "2019", plate: "AE123BC", amount: 8_000, vehicleValue: 32_900, term: 12,
  name: "Martín Quiroga", cuit: "20-99300111-3", email: "martin@example.com", phone: "+54 9 11 5550-0101",
};
const errors = (patch: Partial<RequestDraft>) => requestErrors({ ...OK, ...patch }, NOW);

describe("control de la solicitud", () => {
  it("deja pasar una bien cargada, con o sin patente", () => {
    expect(errors({})).toEqual({});
    expect(errors({ plate: "", year: "2027" })).toEqual({});
    expect(errors({ plate: "abc 123" })).toEqual({});
  });

  it("acepta DNI de 7 u 8 números", () => {
    expect(errors({ cuit: "99.300.111" })).toEqual({});
    expect(errors({ cuit: "9930011" })).toEqual({});
  });

  it.each([
    [{ cuit: "20-99300111-4" }, "cuit"],
    [{ cuit: "2099300111" }, "cuit"],
    [{ cuit: "" }, "cuit"],
    [{ cuit: "993001" }, "cuit"],
    [{ cuit: "993001112" }, "cuit"],
    [{ plate: "AE12BC" }, "plate"],
    [{ email: "martin@example" }, "email"],
    [{ phone: "123" }, "phone"],
    [{ year: "1889" }, "year"],
    [{ brand: " " }, "brand"],
    [{ name: "" }, "name"],
    [{ amount: null }, "amount"],
    [{ vehicleValue: null }, "vehicleValue"],
    [{ term: null }, "term"],
  ] as [Partial<RequestDraft>, string][])("marca solo el campo con error: %o", (patch, field) => {
    expect(Object.keys(errors(patch))).toEqual([field]);
  });

  it("compara nombres sin importar orden, acentos ni segundo nombre", () => {
    expect(sameName("martin quiroga", "Martín Quiroga")).toBe(true);
    expect(sameName("Quiroga, Martín", "Martín Alberto Quiroga")).toBe(true);
    expect(sameName("Martín Quiroga", "Valeria Domínguez")).toBe(false);
    expect(sameName("Martín Gómez", "Martín Quiroga")).toBe(false);
    expect(sameName("Martín", "Martín Quiroga")).toBe(false);
  });

  it("compara el auto con el de la patente", () => {
    const hilux = { brand: "Toyota", model: "Hilux", year: 2019 };
    expect(sameVehicle({ brand: "toyota", model: "Hilux SRV", year: "2019" }, hilux)).toBe(true);
    expect(sameVehicle({ brand: "Toyota", model: "Hilux", year: "2020" }, hilux)).toBe(false);
    expect(sameVehicle({ brand: "Toyota", model: "Corolla", year: "2019" }, hilux)).toBe(false);
  });
});
