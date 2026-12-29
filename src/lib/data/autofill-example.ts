import type { Vehicle } from "../domain/types";
import { normalizeCuit, normalizePlate } from "../domain/validation";

/**
 * Datos inventados para probar el autocompletado. No son precios de mercado ni personas reales.
 * Al conectar la base de precios y las consultas por CUIT y patente, solo cambia lo que
 * hay adentro de estas funciones.
 */

/** Marca, modelo y valor en dólares de uno de 2026. */
const PRICES: [brand: string, model: string, value: number][] = [
  ["Toyota", "Hilux", 54_680],
  ["Toyota", "Corolla Cross", 41_000],
  ["Toyota", "Corolla", 34_500],
  ["Toyota", "Etios", 19_800],
  ["Toyota", "Yaris", 25_500],
  ["Toyota", "SW4", 71_000],
  ["Volkswagen", "Amarok", 52_000],
  ["Volkswagen", "Gol", 17_500],
  ["Volkswagen", "Polo", 25_000],
  ["Volkswagen", "T-Cross", 33_500],
  ["Volkswagen", "Taos", 41_500],
  ["Volkswagen", "Vento", 36_000],
  ["Ford", "Ranger", 53_000],
  ["Ford", "EcoSport", 24_500],
  ["Ford", "Focus", 23_500],
  ["Ford", "Ka", 17_800],
  ["Ford", "Territory", 38_500],
  ["Chevrolet", "Cruze", 29_500],
  ["Chevrolet", "Onix", 22_500],
  ["Chevrolet", "S10", 49_500],
  ["Chevrolet", "Tracker", 33_000],
  ["Fiat", "Cronos", 21_500],
  ["Fiat", "Argo", 20_500],
  ["Fiat", "Toro", 38_000],
  ["Peugeot", "208", 25_500],
  ["Peugeot", "2008", 34_000],
  ["Peugeot", "308", 27_000],
  ["Renault", "Kwid", 16_800],
  ["Renault", "Sandero", 20_000],
  ["Renault", "Duster", 29_500],
  ["Renault", "Kangoo", 27_500],
  ["Nissan", "Frontier", 47_500],
  ["Nissan", "Kicks", 32_500],
  ["Nissan", "Versa", 26_500],
  ["Honda", "HR-V", 39_500],
  ["Honda", "Civic", 41_000],
  ["Jeep", "Renegade", 34_000],
  ["Jeep", "Compass", 45_500],
  ["Citroën", "C3", 21_500],
  ["Citroën", "C4 Cactus", 28_000],
];
const NEWEST = 2026;

const PEOPLE: Record<string, string> = {
  "20993001113": "Martín Quiroga",
  "27993002459": "Valeria Domínguez",
  "20993003787": "Sergio Bianchi",
  "27993004125": "Natalia Ferrari",
  "30993005696": "Transportes del Litoral SRL",
};

const PLATES: Record<string, Pick<Vehicle, "brand" | "model" | "year">> = {
  AE123BC: { brand: "Toyota", model: "Hilux", year: 2019 },
  AF456DE: { brand: "Volkswagen", model: "Amarok", year: 2022 },
  AD789FG: { brand: "Ford", model: "EcoSport", year: 2018 },
  AG234HJ: { brand: "Fiat", model: "Cronos", year: 2023 },
  PLM567: { brand: "Peugeot", model: "208", year: 2015 },
};

/** Sin mayúsculas, acentos ni signos: "Citroën C-4" y "citroen c4" son lo mismo. */
const words = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f-]/g, "").toLowerCase().trim().split(/\s+/).join(" ");

/** Valor de referencia en dólares. null: faltan datos o no está en la lista. */
export function vehiclePrice({ brand, model, year }: { brand: string; model: string; year: string }): number | null {
  const age = NEWEST - Number(year);
  if (!/^\d{4}$/.test(year) || age < -1 || age > 25) return null;
  // La versión puede venir después: "Hilux SRV" usa el valor de Hilux. Gana el nombre más largo.
  const found = PRICES.filter(([b, m]) => words(b) === words(brand) && `${words(model)} `.startsWith(`${words(m)} `)).sort((a, b) => b[1].length - a[1].length)[0];
  return found ? Math.round((found[2] * 0.93 ** Math.max(age, 0)) / 100) * 100 : null;
}

export const vehicleByPlate = (plate: string) => PLATES[normalizePlate(plate)] ?? null;

export const nameByCuit = (cuit: string): string | null => PEOPLE[normalizeCuit(cuit)] ?? null;
