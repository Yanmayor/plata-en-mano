export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

export function addBusinessDays(date: Date, days: number): Date {
  const result = new Date(date);
  let left = days;
  while (left > 0) {
    result.setDate(result.getDate() + 1);
    if (result.getDay() !== 0 && result.getDay() !== 6) left--;
  }
  return result;
}

/** Día local en formato AAAA-MM-DD, sin corrimientos de huso horario. */
export function toDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const argentina = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

/** Día en Argentina, sin importar en qué país corra el servidor. */
export const argentinaDay = (date: Date) => argentina.format(date);

export function parseDate(value: string): Date {
  return new Date(value.length === 10 ? `${value}T12:00:00` : value);
}

export function daysBetween(from: string | Date, to: string | Date): number {
  const a = typeof from === "string" ? parseDate(from) : from;
  const b = typeof to === "string" ? parseDate(to) : to;
  return (b.getTime() - a.getTime()) / 86_400_000;
}
