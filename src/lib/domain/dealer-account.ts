import type { Operation } from "./types";

/** Lo que Plata en Mano le debe a la concesionaria por una prenda. */
export interface Payout {
  due: number;
  paid: number;
  left: number;
}
type Row = Pick<Operation, "code" | "amount" | "status">;
type Amounts = Record<string, number>;

/** null: todavía no se aprobó o no avanzó, así que no hay nada para pagar. */
export function payoutOf(op: Row, advances: Amounts): Payout | null {
  if (op.status === "en_revision" || op.status === "rechazada") return null;
  const paid = op.status === "liberada" ? op.amount : Math.min(advances[op.code] ?? 0, op.amount);
  return { due: op.amount, paid, left: op.amount - paid };
}

export function accountOf(operations: Row[], advances: Amounts, debts: Amounts): Payout & { clientsOwe: number } {
  const account = { due: 0, paid: 0, left: 0, clientsOwe: 0 };
  for (const op of operations) {
    const payout = payoutOf(op, advances);
    account.due += payout?.due ?? 0;
    account.paid += payout?.paid ?? 0;
    account.left += payout?.left ?? 0;
    account.clientsOwe += debts[op.code] ?? 0;
  }
  return account;
}
