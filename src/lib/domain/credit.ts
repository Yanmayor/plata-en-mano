import { addMonths, parseDate, toDay } from "./dates";
import type { Currency, Operation, Settings } from "./types";

/** Cuota fija por sistema francés. `monthlyRate` en %. */
export function installmentOf(principal: number, monthlyRate: number, term: number): number {
  if (principal <= 0 || term <= 0) return 0;
  const r = monthlyRate / 100;
  if (r === 0) return principal / term;
  return (principal * r) / (1 - (1 + r) ** -term);
}

export function ltvOf(amount: number, vehicleValue: number): number {
  return vehicleValue > 0 ? (amount / vehicleValue) * 100 : 0;
}

export type QuoteStatus = "incompleta" | "automatica" | "evaluacion" | "excede";

export interface QuoteInput {
  currency: Currency;
  amount: number | null;
  vehicleValue: number | null;
  term: number | null;
}

export interface Quote {
  status: QuoteStatus;
  ltv: number;
  monthlyRate: number;
  installment: number;
  total: number;
  downPayment: number;
  autoAmount: number;
  maxAmount: number;
}

export function quote(input: QuoteInput, settings: Settings): Quote {
  const value = input.vehicleValue ?? 0;
  const amount = input.amount ?? 0;
  const monthlyRate = settings.rates[input.currency];
  const ltv = ltvOf(amount, value);
  const term = input.term ?? 0;
  const installment = installmentOf(amount, monthlyRate, term);

  let status: QuoteStatus = "incompleta";
  if (amount > 0 && value > 0 && term > 0) {
    if (ltv > settings.maxLtv) status = "excede";
    else if (ltv > settings.autoLtv) status = "evaluacion";
    else status = "automatica";
  }

  return {
    status,
    ltv,
    monthlyRate,
    installment,
    total: installment * term,
    downPayment: Math.max(value - amount, 0),
    autoAmount: Math.floor((value * settings.autoLtv) / 100),
    maxAmount: Math.floor((value * settings.maxLtv) / 100),
  };
}

export interface ScheduleRow {
  number: number;
  dueDate: string;
  payment: number;
  interest: number;
  capital: number;
  balance: number;
}

export function scheduleOf(
  principal: number,
  monthlyRate: number,
  term: number,
  start: Date,
): ScheduleRow[] {
  const payment = installmentOf(principal, monthlyRate, term);
  let balance = principal;
  return Array.from({ length: term }, (_, i) => {
    const interest = (balance * monthlyRate) / 100;
    const capital = payment - interest;
    balance = i === term - 1 ? 0 : balance - capital;
    return {
      number: i + 1,
      dueDate: toDay(addMonths(start, i + 1)),
      payment,
      interest,
      capital,
      balance,
    };
  });
}

export interface LoanPosition {
  schedule: ScheduleRow[];
  /** true cuando el dinero ya salió y los vencimientos son firmes. */
  confirmed: boolean;
  outstanding: number;
  overdue: ScheduleRow[];
  next: ScheduleRow | null;
}

/** Estado del crédito a hoy. Antes de liberar, los vencimientos son estimados. */
export function loanPosition(op: Operation, now: Date): LoanPosition {
  const start = op.releasedAt ?? op.payoutDate;
  const schedule = scheduleOf(op.amount, op.monthlyRate, op.term, start ? parseDate(start) : now);
  const confirmed = op.releasedAt !== null;
  const today = toDay(now);
  const paid = op.paidInstallments;
  return {
    schedule,
    confirmed,
    outstanding: paid === 0 ? op.amount : schedule[paid - 1].balance,
    overdue: confirmed ? schedule.slice(paid).filter((row) => row.dueDate < today) : [],
    next: schedule.slice(paid).find((row) => row.dueDate >= today) ?? null,
  };
}
