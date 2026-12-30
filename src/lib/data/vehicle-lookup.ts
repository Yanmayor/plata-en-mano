import type { Vehicle } from "../domain/types";
import { vehicleByPlate, vehiclePrice } from "./autofill-example";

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
