import type { OperationEvent } from "./types";

/** La profesión va en el historial del pedido, porque la base todavía no tiene un campo para guardarla. */
const PROFESSION = "Profesión del cliente: ";
export const professionMessage = (profession: string) => PROFESSION + profession;

export const professionOf = (events: OperationEvent[], operationId: string): string | null =>
  events.find((e) => e.operationId === operationId && e.message.startsWith(PROFESSION))?.message.slice(PROFESSION.length) ?? null;
