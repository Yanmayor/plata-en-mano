import { describe, expect, it } from "vitest";
import { isValidCuit } from "../domain/validation";
import { nameByCuit, vehiclePrice } from "./autofill-example";
import { findVehicle } from "./vehicle-lookup";

const price = (brand: string, model: string, year: string) => vehiclePrice({ brand, model, year });

describe("autocompletado de ejemplo", () => {
  it("encuentra el valor con marca, modelo y año", () => {
    expect(price("Toyota", "Hilux", "2019")).toBe(32_900);
    expect(price(" toyota ", "HILUX SRV 4x4", "2019")).toBe(32_900);
    expect(price("citroen", "c4 cactus feel", "2024")).toBe(price("Citroën", "C4 Cactus", "2024"));
    expect(price("Toyota", "Corolla Cross XEi", "2024")).toBeGreaterThan(price("Toyota", "Corolla XEi", "2024")!);
  });

  it("no inventa un valor si falta algo o no lo conoce", () => {
    for (const [brand, model, year] of [["Toyota", "Hilux", "201"], ["Toyota", "", "2019"], ["", "Hilux", "2019"], ["Toyota", "Hil", "2019"], ["Ford", "Hilux", "2019"], ["Toyota", "Hilux", "1980"]] as const) {
      expect(price(brand, model, year)).toBeNull();
    }
  });

  it("encuentra el nombre con o sin guiones", () => {
    expect(nameByCuit("20-99300111-3")).toBe("Martín Quiroga");
    expect(isValidCuit("20993001113")).toBe(true);
    expect(nameByCuit("20-12345678-6")).toBeNull();
  });

  it("con la patente trae el auto y su valor", async () => {
    expect(await findVehicle("ae 123 bc")).toEqual({ brand: "Toyota", model: "Hilux", year: 2019, value: 32_900 });
    expect(await findVehicle("AA111AA")).toBeNull();
  });
});
