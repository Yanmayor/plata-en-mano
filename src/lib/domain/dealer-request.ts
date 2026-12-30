import { isOpen, STATUS, type Tone } from "./pipeline";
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

/** Quién la tiene tomada. Al terminar (liberada o rechazada) deja de estar tomada. */
export const takenBy = (op: Pick<Operation, "status" | "advisorId">) => (isOpen(op.status) ? op.advisorId : null);

/** Libre para tomar. Una rechazada también, para poder reabrirla. */
export const isAvailable = (op: State) => takenBy(op) === null && op.status !== "liberada" && !isCancelled(op);

/** Hasta acá se puede pedir un cambio. Después la prenda ya está en trámite. */
export const acceptsChanges = (op: Pick<Operation, "status">) => ["en_revision", "aprobada", "documentacion"].includes(op.status);

export const statusLabel = (op: Pick<Operation, "status" | "rejectionReason">): { label: string; tone: Tone | "idle" } =>
  isCancelled(op) ? { label: "Cancelada", tone: "idle" } : STATUS[op.status];

/** Hasta este plazo no hay aviso. Más largo, el pedido queda sujeto a aprobación. */
const LONGEST_FREE_TERM = 18;
export const termNeedsApproval = (term: number | null) => term !== null && term > LONGEST_FREE_TERM;

/** Las etapas con las que la concesionaria filtra. Cada operación está en una sola. */
export type RequestState = "pendiente" | "proceso" | "aprobado" | "prenda" | "liberada" | "rechazado" | "cancelado";

export const REQUEST_STATES: Record<RequestState, { label: string; tone: Tone | "idle"; text: string }> = {
  pendiente: { label: "Pendiente", tone: "idle", text: "Todavía no lo tomó nadie. Lo podés editar." },
  proceso: { label: "En proceso", tone: "warn", text: "Lo está evaluando un asesor." },
  aprobado: { label: "Aprobado", tone: "ok", text: "El crédito está aprobado." },
  prenda: { label: "En prenda", tone: "warn", text: "Se está preparando la prenda." },
  liberada: { label: "Liberada", tone: "ok", text: "El dinero ya se liberó. Podés entregar el auto." },
  rechazado: { label: "Rechazado", tone: "bad", text: "La solicitud no fue aprobada." },
  cancelado: { label: "Cancelado", tone: "idle", text: "Se canceló. Queda guardado con su historial." },
};

export function requestStateOf(op: State): RequestState {
  if (isCancelled(op)) return "cancelado";
  if (op.status === "rechazada") return "rechazado";
  if (op.status === "aprobada" || op.status === "liberada") return op.status === "aprobada" ? "aprobado" : "liberada";
  if (op.status !== "en_revision") return "prenda";
  return isPending(op) ? "pendiente" : "proceso";
}

/** Qué puede hacer la concesionaria desde la lista. En las demás etapas solo sigue el estado. */
export function requestActions(op: Sent & State, userId: string): { edit: "Editar" | "Pedir un cambio" | null; cancel: boolean } {
  const state = sentByDealer(op) ? requestStateOf(op) : null;
  return {
    edit: state === "pendiente" ? "Editar" : state === "aprobado" ? "Pedir un cambio" : null,
    cancel: state === "pendiente" && op.createdBy === userId,
  };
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
