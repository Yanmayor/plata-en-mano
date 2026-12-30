export function normalizeCuit(value: string): string {
  return value.replace(/\D/g, "");
}

/** Valida los 11 dígitos y el dígito verificador. */
export function isValidCuit(value: string): boolean {
  const digits = normalizeCuit(value);
  if (digits.length !== 11) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(digits[i]), 0);
  const check = (11 - (sum % 11)) % 11;
  return check === Number(digits[10]);
}

/** 7 u 8 números. */
export const isValidDni = (value: string) => /^\d{7,8}$/.test(normalizeCuit(value)) && Number(normalizeCuit(value)) >= 1_000_000;

export const isValidIdentity = (value: string) => isValidDni(value) || isValidCuit(value);

/**
 * Cómo se guarda el documento. La base solo acepta 11 números, así que el DNI va completado con
 * ceros adelante: ningún CUIT empieza con 000. Al agregar un campo para el DNI, se cambia acá.
 */
export const storedIdentity = (value: string) => (isValidDni(value) ? normalizeCuit(value).padStart(11, "0") : normalizeCuit(value));

/** El DNI de un documento guardado. null: es el CUIT de una empresa. */
export const dniOf = (stored: string): string | null =>
  stored.startsWith("000") ? String(Number(stored)) : /^2\d{10}$/.test(stored) ? String(Number(stored.slice(2, 10))) : null;

/** El CUIT de una persona lleva su DNI adentro: con cualquiera de los dos es la misma. */
export const samePerson = (a: string, b: string) => a === b || (dniOf(a) !== null && dniOf(a) === dniOf(b) && (a.startsWith("000") || b.startsWith("000")));

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const isValidPhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
};

export const normalizePlate = (value: string) => value.replace(/[^a-z0-9]/gi, "").toUpperCase();

/** Formato Mercosur (AB123CD) o anterior (ABC123). */
export const isValidPlate = (value: string) =>
  /^([A-Z]{2}\d{3}[A-Z]{2}|[A-Z]{3}\d{3})$/.test(normalizePlate(value));
