import { parseDate } from "./domain/dates";
import type { Currency } from "./domain/types";

const integer = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

export const SYMBOL: Record<Currency, string> = { ARS: "$", USD: "US$" };

export const number = (value: number) => integer.format(value);
export const percent = (value: number) => `${decimal.format(value)}%`;
/** Las tasas llevan hasta dos decimales: 3,25% no es lo mismo que 3,3%. */
export const ratePercent = (value: number) => `${value.toLocaleString("es-AR", { maximumFractionDigits: 2 })}%`;
export const money = (value: number, currency: Currency) =>
  `${SYMBOL[currency]} ${integer.format(value)}`;

/** Con centavos solo si los tiene: para cuotas que se comparan con una planilla. */
export const exactMoney = (value: number, currency: Currency) => {
  const cents = Math.round(value * 100) % 100 !== 0;
  return `${SYMBOL[currency]} ${value.toLocaleString("es-AR", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
};

/** Montos largos en millones, para indicadores. */
export const compactMoney = (value: number, currency: Currency) =>
  value >= 1_000_000
    ? `${SYMBOL[currency]} ${decimal.format(value / 1_000_000)} M`
    : money(value, currency);

const short = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
const long = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });

export const shortDate = (value: string) => short.format(parseDate(value));
export const longDate = (value: string) => long.format(parseDate(value)).replaceAll(" de ", " ");
export const dateTime = (value: string) => `${short.format(parseDate(value))}, ${time.format(parseDate(value))}`;

export function elapsed(from: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - parseDate(from).getTime()) / 60_000));
  if (minutes < 1) return "recién";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 día" : `${days} días`;
}

const isDni = (value: string) => /^000\d{8}$/.test(value);
/** El documento guardado, como se lee: 20-12345678-9 si es CUIT, 12.345.678 si es DNI. */
export const cuit = (value: string) =>
  isDni(value) ? String(Number(value)).replace(/\B(?=(\d{3})+$)/g, ".") : value.replace(/^(\d{2})(\d{8})(\d)$/, "$1-$2-$3");
export const identityKind = (value: string) => (isDni(value) ? "DNI" : "CUIT");
export const plate = (value: string | null) =>
  value ? value.replace(/^([A-Z]{2})(\d{3})([A-Z]{2})$/, "$1 $2 $3").replace(/^([A-Z]{3})(\d{3})$/, "$1 $2") : "Sin patentar";
export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${decimal.format(bytes / 1024 / 1024)} MB`;

export const whatsapp = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
export const mailto = (email: string, subject: string) =>
  `mailto:${email}?subject=${encodeURIComponent(subject)}`;

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");
