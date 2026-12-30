import { money } from "../format";
import type { Currency, Operation, OperationEvent } from "./types";

/** Lo que ven todos en el historial: solo que falta confirmar, sin la comparación. */
export const VALUE_PENDING = "Valor del auto pendiente de confirmación";
/** Así empieza el movimiento que cierra la confirmación. */
export const VALUE_SETTLED = "Valor del auto confirmado";

const FLAG = "Valor a confirmar: ";
const signed = (difference: number, currency: Currency) => `${difference > 0 ? "+" : "-"}${money(Math.abs(difference), currency)}`;

/** Movimiento interno con la comparación. La base no se lo entrega a la concesionaria ni al cliente. */
export const flagMessage = (reference: number, proposed: number, currency: Currency) =>
  `${FLAG}referencia ${money(reference, currency)}, puso ${money(proposed, currency)} (${signed(proposed - reference, currency)})`;

const last = (events: OperationEvent[], operationId: string, test: (message: string) => boolean) =>
  events
    .map((event, i) => ({ ...event, i }))
    .filter((e) => e.operationId === operationId && test(e.message))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.i - a.i)[0] ?? null;

/** Hay un valor propuesto que Plata en Mano todavía no confirmó. */
export const isValuePending = (events: OperationEvent[], op: Pick<Operation, "id" | "status">) =>
  op.status === "en_revision" && last(events, op.id, (m) => m === VALUE_PENDING || m.startsWith(VALUE_SETTLED))?.message === VALUE_PENDING;

/** La última comparación guardada. null: siempre usó la referencia, o quien mira no es del equipo. */
export function valueFlagOf(events: OperationEvent[], operationId: string): { reference: number; proposed: number } | null {
  const found = last(events, operationId, (m) => m.startsWith(FLAG))?.message.match(/referencia \D*([\d.]+), puso \D*([\d.]+)/);
  return found ? { reference: Number(found[1].replaceAll(".", "")), proposed: Number(found[2].replaceAll(".", "")) } : null;
}
