import type { Operation, Settings } from "../domain/types";

/* La base usa nombres_asi y la aplicación nombresAsi. */

type Row = Record<string, unknown>;

const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** El auto y las tasas son objetos en la aplicación y columnas sueltas en la base. */
export function toRow(value: object): Row {
  const row: Row = {};
  for (const [key, field] of Object.entries(value)) {
    if (field === undefined) continue;
    if (key === "vehicle") {
      const { brand, model, year, plate } = field as Operation["vehicle"];
      Object.assign(row, { vehicle_brand: brand, vehicle_model: model, vehicle_year: year, vehicle_plate: plate });
    } else if (key === "rates") {
      const rates = field as Settings["rates"];
      Object.assign(row, { rate_ars: rates.ARS, rate_usd: rates.USD });
    } else row[snake(key)] = field;
  }
  return row;
}

export function fromRow<T>(row: Row): T {
  const value: Row = {};
  for (const [key, field] of Object.entries(row)) {
    if (key === "auth_id" || key.startsWith("vehicle_") && key !== "vehicle_value" || key.startsWith("rate_")) continue;
    value[camel(key)] = key.endsWith("_at") && field ? new Date(field as string).toISOString() : field;
  }
  if ("vehicle_brand" in row) {
    value.vehicle = { brand: row.vehicle_brand, model: row.vehicle_model, year: row.vehicle_year, plate: row.vehicle_plate };
  }
  if ("rate_ars" in row) value.rates = { ARS: row.rate_ars, USD: row.rate_usd };
  return value as T;
}
