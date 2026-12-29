import { loanPosition } from "./domain/credit";
import { daysBetween } from "./domain/dates";
import { isCancelled } from "./domain/dealer-request";
import { isOpen, STAGES } from "./domain/pipeline";
import type { Currency, Operation } from "./domain/types";

const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export function portfolioMetrics(operations: Operation[], currency: Currency, now: Date) {
  const ops = operations.filter((op) => op.currency === currency);
  const released = ops.filter((op) => op.releasedAt);
  const loans = released.map((op) => ({ op, position: loanPosition(op, now) }));
  const active = loans.filter(({ position }) => position.outstanding > 0);
  const portfolio = active.reduce((sum, { position }) => sum + position.outstanding, 0);
  const late = active.filter(({ position }) => position.overdue.length > 0);
  const atRisk = late.reduce((sum, { position }) => sum + position.outstanding, 0);

  const months = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const inMonth = released.filter((op) => {
      const date = new Date(op.releasedAt!);
      return date.getFullYear() === start.getFullYear() && date.getMonth() === start.getMonth();
    });
    return {
      start,
      amount: inMonth.reduce((sum, op) => sum + op.amount, 0),
      count: inMonth.length,
    };
  });

  return {
    portfolio,
    activeCount: active.length,
    released: released.reduce((sum, op) => sum + op.amount, 0),
    inProgress: ops.filter((op) => isOpen(op.status)).reduce((sum, op) => sum + op.amount, 0),
    late,
    /** Saldo de los créditos con alguna cuota vencida, sobre la cartera activa. */
    lateRate: portfolio ? (atRisk / portfolio) * 100 : 0,
    months,
  };
}

export function processMetrics(operations: Operation[]) {
  const resolved = operations.filter((op) => op.approvedAt || (op.status === "rechazada" && !isCancelled(op)));
  const approved = operations.filter((op) => op.approvedAt);
  const released = operations.filter((op) => op.releasedAt);
  return {
    stages: STAGES.map((status) => ({
      status,
      count: operations.filter((op) => op.status === status).length,
    })),
    open: operations.filter((op) => isOpen(op.status)).length,
    approvalRate: resolved.length ? (approved.length / resolved.length) * 100 : null,
    daysToApprove: average(approved.map((op) => daysBetween(op.createdAt, op.approvedAt!))),
    daysToRelease: average(released.map((op) => daysBetween(op.createdAt, op.releasedAt!))),
  };
}
