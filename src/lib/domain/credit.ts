import { addMonths, parseDate, toDay } from "./dates";
import type { Currency, DealerRates, Operation, RateTable, Settings } from "./types";

/** Cuota fija por sistema francés. `monthlyRate` en %. */
export function installmentOf(principal: number, monthlyRate: number, term: number): number {
  if (principal <= 0 || term <= 0) return 0;
  const r = monthlyRate / 100;
  if (r === 0) return principal / term;
  return (principal * r) / (1 - (1 + r) ** -term);
}

/** Todo lo que define el precio de un crédito, además del monto y el plazo. */
export type Charges = Pick<Operation, "monthlyRate" | "openingFee" | "installmentFee" | "rounding" | "minPayment">;

/** Lo que se paga por mes: la cuota pura más los cargos, redondeada para arriba y nunca menor al piso. */
export function paymentOf(principal: number, charges: Charges, term: number): number {
  if (principal <= 0 || term <= 0) return 0;
  const { monthlyRate, openingFee, installmentFee, rounding, minPayment } = charges;
  const payment = installmentOf(principal, monthlyRate, term) + openingFee / term + installmentFee;
  // El margen evita que un error de decimales suba un escalón de más.
  return Math.max(rounding > 0 ? Math.ceil((payment - 1e-6) / rounding) * rounding : payment, minPayment);
}

/**
 * Los cargos de un monto y un plazo. Si por bajar la tasa saliera más barato que un monto
 * de un rango anterior, lleva como piso esa cuota: pedir más nunca devuelve menos.
 */
export function chargesOf(table: RateTable, amount: number, term: number): Charges {
  const { ranges, openingFee, installmentFee, rounding } = table;
  const found = ranges.findIndex((r) => r.upTo === null || amount <= r.upTo);
  const index = found === -1 ? ranges.length - 1 : found;
  const at = (i: number): Charges => ({ monthlyRate: ranges[i].rate, openingFee, installmentFee, rounding, minPayment: 0 });
  // Dentro de un rango la cuota sube con el monto: la más alta es la de su límite.
  const floor = Math.max(0, ...ranges.slice(0, index).map((r, i) => paymentOf(r.upTo ?? 0, at(i), term)).filter(Number.isFinite));
  const charges = at(index);
  return paymentOf(amount, charges, term) < floor ? { ...charges, minPayment: floor } : charges;
}

/** Las tasas propias valen para las solicitudes que manda la concesionaria. */
export function tableFor(rates: DealerRates[], op: Pick<Operation, "dealerId" | "createdBy" | "clientId" | "currency">): RateTable | undefined {
  if (!op.dealerId || op.createdBy === op.clientId) return undefined;
  return rates.find((r) => r.dealerId === op.dealerId)?.pricing[op.currency];
}

/** Si cambia el monto puede cambiar de rango. Si no, sigue con lo que tenía. */
export function repriced(op: Operation, amount: number, term: number, table: RateTable | undefined): Charges {
  const current = table && chargesOf(table, amount, term);
  if (current && amount !== op.amount) return current;
  const { monthlyRate, openingFee, installmentFee, rounding } = op;
  const kept = { monthlyRate, openingFee, installmentFee, rounding };
  if (term === op.term) return { ...kept, minPayment: amount === op.amount ? op.minPayment : 0 };
  // El piso depende del plazo. Con otro cuadro de tasas ya no corresponde: vale lo que tenía.
  const same = current && (Object.keys(kept) as (keyof typeof kept)[]).every((key) => current[key] === kept[key]);
  return { ...kept, minPayment: same ? current.minPayment : 0 };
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

export interface Quote extends Charges {
  status: QuoteStatus;
  ltv: number;
  installment: number;
  total: number;
  downPayment: number;
  autoAmount: number;
  maxAmount: number;
}

export function quote(input: QuoteInput, settings: Settings, table?: RateTable): Quote {
  const value = input.vehicleValue ?? 0;
  const amount = input.amount ?? 0;
  const term = input.term ?? 0;
  const charges = table
    ? chargesOf(table, amount, term)
    : { monthlyRate: settings.rates[input.currency], openingFee: 0, installmentFee: 0, rounding: 0, minPayment: 0 };
  const ltv = ltvOf(amount, value);
  const installment = paymentOf(amount, charges, term);

  let status: QuoteStatus = "incompleta";
  if (amount > 0 && value > 0 && term > 0) {
    if (ltv > settings.maxLtv) status = "excede";
    else if (ltv > settings.autoLtv) status = "evaluacion";
    else status = "automatica";
  }

  return {
    ...charges,
    status,
    ltv,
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
  /** Gastos y redondeo: lo que no es capital ni interés. */
  charges: number;
  balance: number;
}

export function scheduleOf(
  principal: number,
  monthlyRate: number,
  term: number,
  start: Date,
  payment = installmentOf(principal, monthlyRate, term),
): ScheduleRow[] {
  const base = installmentOf(principal, monthlyRate, term);
  let balance = principal;
  return Array.from({ length: term }, (_, i) => {
    const interest = (balance * monthlyRate) / 100;
    const capital = base - interest;
    balance = i === term - 1 ? 0 : balance - capital;
    return {
      number: i + 1,
      dueDate: toDay(addMonths(start, i + 1)),
      payment,
      interest,
      capital,
      charges: payment - base,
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
  const schedule = scheduleOf(op.amount, op.monthlyRate, op.term, start ? parseDate(start) : now, paymentOf(op.amount, op, op.term));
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
