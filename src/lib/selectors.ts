import { takenBy } from "./domain/dealer-request";
import { isValuePending } from "./domain/value-check";
import type {
  Dealer,
  DealerRates,
  Operation,
  OperationDocument,
  OperationEvent,
  Settings,
  User,
} from "./domain/types";

export interface Snapshot {
  users: User[];
  dealers: Dealer[];
  /** Un admin o asesor ve todas; una concesionaria, las suyas; un cliente, ninguna. */
  dealerRates: DealerRates[];
  operations: Operation[];
  documents: OperationDocument[];
  events: OperationEvent[];
  settings: Settings;
  /** Momento de la última lectura. Las pantallas calculan fechas contra este valor. */
  now: Date;
}

export interface OperationView extends Operation {
  client: User;
  dealer: Dealer | null;
  advisor: User | null;
  /** Quién la está gestionando ahora. */
  taker: User | null;
  documents: OperationDocument[];
  /** El valor del auto espera la confirmación de Plata en Mano. */
  valuePending: boolean;
}

export function canSee(op: Operation, me: User): boolean {
  switch (me.role) {
    case "cliente":
      return op.clientId === me.id;
    case "concesionaria":
      return op.dealerId !== null && op.dealerId === me.dealerId;
    case "asesor":
      return op.advisorId === null || op.advisorId === me.id;
    case "admin":
      return true;
  }
}

/** Operaciones visibles para el usuario, de la más nueva a la más vieja. */
export function operationsFor(data: Snapshot, me: User): OperationView[] {
  const users = new Map(data.users.map((u) => [u.id, u]));
  const dealers = new Map(data.dealers.map((d) => [d.id, d]));
  return data.operations
    .filter((op) => canSee(op, me))
    .map((op) => ({
      ...op,
      client: users.get(op.clientId)!,
      dealer: op.dealerId ? (dealers.get(op.dealerId) ?? null) : null,
      advisor: op.advisorId ? (users.get(op.advisorId) ?? null) : null,
      taker: users.get(takenBy(op) ?? "") ?? null,
      documents: data.documents.filter((d) => d.operationId === op.id),
      valuePending: isValuePending(data.events, op),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const vehicleName = (op: Pick<Operation, "vehicle">) =>
  `${op.vehicle.brand} ${op.vehicle.model}`;

export function matches(op: OperationView, query: string): boolean {
  const clean = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const haystack = clean(
    [op.code, op.client.name, op.client.cuit, op.dealer?.name, vehicleName(op), op.vehicle.plate].join(" "),
  );
  return clean(query).split(/\s+/).every((word) => haystack.includes(word));
}
