import { STATUS, type Tone } from "./pipeline";
import type { ClientType, Operation, Vehicle } from "./types";

type Sent = Pick<Operation, "dealerId" | "createdBy" | "clientId">;
type State = Pick<Operation, "status" | "advisorId" | "rejectionReason">;

export const CANCELLED_BY = {
  concesionaria: "Cancelada por la concesionaria.",
  cliente: "Cancelada por el cliente.",
} as const;

/** Con esto empieza el movimiento que deja un cambio pedido, sin aplicar. */
export const CHANGE_REQUESTED = "Pidió un cambio: ";

/** La mandó la concesionaria, no el cliente por su cuenta. */
export const sentByDealer = (op: Sent) => op.dealerId !== null && op.createdBy !== op.clientId;

/** Cancelar cierra la solicitud igual que un rechazo; el motivo dice que fue una cancelación. */
export const isCancelled = (op: Pick<Operation, "status" | "rejectionReason">) =>
  op.status === "rechazada" && (Object.values(CANCELLED_BY) as (string | null)[]).includes(op.rejectionReason);

/** Nadie de Plata en Mano la tomó todavía. */
export const isPending = (op: Pick<Operation, "status" | "advisorId">) => op.status === "en_revision" && op.advisorId === null;

/** Hasta acá se puede pedir un cambio. Después la prenda ya está en trámite. */
export const acceptsChanges = (op: Pick<Operation, "status">) => ["en_revision", "aprobada", "documentacion"].includes(op.status);

export const statusLabel = (op: Pick<Operation, "status" | "rejectionReason">): { label: string; tone: Tone | "idle" } =>
  isCancelled(op) ? { label: "Cancelada", tone: "idle" } : STATUS[op.status];

export type RequestState = "pendiente" | "proceso" | "aprobado" | "rechazado" | "cancelado";

export const REQUEST_STATES: Record<RequestState, { label: string; tone: Tone | "idle"; text: string }> = {
  pendiente: { label: "Pendiente", tone: "idle", text: "Todavía no lo tomó nadie. Lo podés editar." },
  proceso: { label: "En proceso", tone: "warn", text: "Lo está evaluando un asesor. Si algo cambió, pedí el cambio." },
  aprobado: { label: "Aprobado", tone: "ok", text: "El crédito está aprobado." },
  rechazado: { label: "Rechazado", tone: "bad", text: "La solicitud no fue aprobada." },
  cancelado: { label: "Cancelado", tone: "idle", text: "Se canceló. Queda guardado con su historial." },
};

export function requestStateOf(op: State): RequestState {
  if (isCancelled(op)) return "cancelado";
  if (op.status === "rechazada") return "rechazado";
  if (op.status !== "en_revision") return "aprobado";
  return isPending(op) ? "pendiente" : "proceso";
}

/** Mientras se evalúa, la concesionaria ve lo mismo en todas las pantallas: Pendiente o En proceso. */
export const reviewLabel = (op: Sent & State) =>
  op.status === "en_revision" && sentByDealer(op) ? REQUEST_STATES[requestStateOf(op)] : null;

export interface RequestEdit {
  vehicle: Vehicle;
  vehicleValue: number | null;
  amount: number | null;
  term: number | null;
  clientType: ClientType;
  /** Algo que no está en el formulario, como un dato del cliente. */
  note: string;
}
