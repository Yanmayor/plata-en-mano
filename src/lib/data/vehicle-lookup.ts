import type { Vehicle } from "../domain/types";
import { vehicleByPlate, vehiclePrice } from "./autofill-example";

/**
 * Si la patente completa el auto y su valor. Hoy se cargan a mano. Para volver a completarlos,
 * conectar la API en findVehicle y pasar esto a true: la pantalla ya está preparada.
 */
export const PLATE_AUTOFILL: boolean = false;

export interface FoundVehicle extends Pick<Vehicle, "brand" | "model" | "year"> {
  /** Valor de referencia en dólares. null: la fuente no lo tiene. */
  value: number | null;
}

/**
 * Busca un auto por patente. null: la fuente no la conoce. Si la consulta falla, lanza un error.
 *
 * Hoy responde con la base de ejemplo. Para conectar una API se cambia solo el interior de esta
 * función: la pantalla ya contempla la espera, la patente desconocida y la falla. La clave de la
 * API no puede ir acá, porque esto corre en el navegador: tiene que llamar a una acción del servidor.
 */
export async function findVehicle(plate: string): Promise<FoundVehicle | null> {
  const found = vehicleByPlate(plate);
  return found && { ...found, value: vehiclePrice({ ...found, year: String(found.year) }) };
}

/** Contra qué se controla el valor cargado. Manda la patente: cambiar el modelo a mano no cambia la referencia. */
export async function referenceValue(vehicle: Vehicle): Promise<number | null> {
  // Si la consulta falla no se frena la solicitud: se compara contra marca, modelo y año.
  const found = vehicle.plate ? await findVehicle(vehicle.plate).catch(() => null) : null;
  return found?.value ?? vehiclePrice({ ...vehicle, year: String(vehicle.year) });
}
