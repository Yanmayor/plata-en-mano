import type { Vehicle } from "./types";
import { isValidCuit, isValidEmail, isValidIdentity, isValidPhone, isValidPlate, normalizeCuit } from "./validation";

export interface RequestDraft {
  brand: string;
  model: string;
  year: string;
  plate: string;
  amount: number | null;
  vehicleValue: number | null;
  term: number | null;
  name: string;
  cuit: string;
  email: string;
  phone: string;
}
export type RequestErrors = Partial<Record<keyof RequestDraft, string>>;

/** Lo que hay que corregir antes de enviar. El servidor vuelve a controlar lo mismo. */
export function requestErrors(draft: RequestDraft, now: Date): RequestErrors {
  const errors: RequestErrors = {};
  const maxYear = now.getFullYear() + 1;
  const year = Number(draft.year);
  const digits = normalizeCuit(draft.cuit).length;

  if (!draft.brand.trim()) errors.brand = "Completá la marca.";
  if (!draft.model.trim()) errors.model = "Completá el modelo.";
  if (!draft.year) errors.year = "Completá el año.";
  else if (year < 1990 || year > maxYear) errors.year = `Tiene que estar entre 1990 y ${maxYear}.`;
  if (draft.plate.trim() && !isValidPlate(draft.plate)) errors.plate = "Patente inválida. Ejemplos: AB123CD o ABC123.";
  if (!draft.amount) errors.amount = "Completá cuánto querés financiar.";
  if (!draft.vehicleValue) errors.vehicleValue = "Completá el valor del auto.";
  if (!draft.term) errors.term = "Elegí un plazo.";
  if (draft.name.trim().length < 3) errors.name = "Completá el nombre.";
  if (!digits) errors.cuit = "Completá el DNI, CUIT o CUIL.";
  else if (digits === 11 && !isValidCuit(draft.cuit)) errors.cuit = "CUIT inválido: hay un número mal.";
  else if (!isValidIdentity(draft.cuit)) errors.cuit = `El DNI tiene 7 u 8 números y el CUIT, 11. Pusiste ${digits}.`;
  if (!draft.email.trim()) errors.email = "Completá el email.";
  else if (!isValidEmail(draft.email)) errors.email = "Email inválido. Ejemplo: nombre@correo.com.";
  if (!draft.phone.trim()) errors.phone = "Completá el celular.";
  else if (!isValidPhone(draft.phone)) errors.phone = "Celular inválido. Incluí el código de área.";
  return errors;
}

const words = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9ñ]+/).filter(Boolean);

/** Acepta otro orden y segundos nombres: "Quiroga, Martín Alberto" y "Martín Quiroga" son la misma persona. */
export function sameName(typed: string, official: string): boolean {
  const [a, b] = [words(typed), words(official)];
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= Math.min(2, long.length) && short.every((word) => long.includes(word));
}

/** El modelo puede traer la versión: "Hilux" y "Hilux SRV" son el mismo auto. */
export function sameVehicle(typed: Pick<RequestDraft, "brand" | "model" | "year">, official: Pick<Vehicle, "brand" | "model" | "year">): boolean {
  const [a, b] = [words(typed.model), words(official.model)];
  const shorter = Math.min(a.length, b.length);
  return (
    words(typed.brand).join() === words(official.brand).join() &&
    Number(typed.year) === official.year &&
    shorter > 0 &&
    a.slice(0, shorter).join() === b.slice(0, shorter).join()
  );
}
