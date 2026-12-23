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

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const isValidPhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
};

export const normalizePlate = (value: string) => value.replace(/[^a-z0-9]/gi, "").toUpperCase();

/** Formato Mercosur (AB123CD) o anterior (ABC123). */
export const isValidPlate = (value: string) =>
  /^([A-Z]{2}\d{3}[A-Z]{2}|[A-Z]{3}\d{3})$/.test(normalizePlate(value));
