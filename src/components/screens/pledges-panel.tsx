"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Badge, Empty } from "@/components/ui/display";
import { Chips, Input } from "@/components/ui/form";
import { ADVANCES, CLIENT_DEBTS } from "@/lib/data/payments-example";
import { accountOf, payoutOf } from "@/lib/domain/dealer-account";
import { isOpen, STAGES, STATUS, type Tone } from "@/lib/domain/pipeline";
import type { OperationStatus } from "@/lib/domain/types";
import { cx, longDate, money, plate } from "@/lib/format";
import { matches, vehicleName, type OperationView } from "@/lib/selectors";

type Filter = "curso" | "cobradas" | "rechazadas";
const FILTERS: { value: Filter; label: string; test(op: OperationView): boolean }[] = [
  { value: "curso", label: "En curso", test: (op) => isOpen(op.status) },
  { value: "cobradas", label: "Cobradas", test: (op) => op.status === "liberada" },
  { value: "rechazadas", label: "No avanzaron", test: (op) => op.status === "rechazada" },
];

/** La respuesta corta para el vendedor. Los motivos quedan del lado de Plata en Mano. */
function answerOf(status: OperationStatus): [string, Tone] {
  if (status === "en_revision") return ["Lo estamos mirando", "warn"];
  return status === "rechazada" ? ["No avanza", "bad"] : ["Apto", "ok"];
}

const sum = (list: OperationView[]) => list.reduce((total, op) => total + op.amount, 0);

/** Las prendas de una concesionaria y su cuenta. `own`: la mira la propia concesionaria, no el admin. */
export function PledgesPanel({ operations, own, empty }: { operations: OperationView[]; own: boolean; empty: ReactNode }) {
  const { settings } = usePlatform().data;
  const [filter, setFilter] = useState<Filter>("curso");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const currency = settings.currencies[0];
  const upcoming = operations.filter((op) => op.payoutDate && isOpen(op.status)).sort((a, b) => a.payoutDate!.localeCompare(b.payoutDate!));
  const next = upcoming.find((op) => payoutOf(op, ADVANCES)?.left);
  const reviewing = operations.filter((op) => op.status === "en_revision");
  const account = accountOf(operations, ADVANCES, CLIENT_DEBTS);
  const test = FILTERS.find((f) => f.value === filter)!.test;
  const rows = operations.filter((op) => test(op) && matches(op, query));
  // En curso, primero lo que se cobra antes.
  if (filter === "curso") rows.sort((a, b) => (a.payoutDate ?? "9999").localeCompare(b.payoutDate ?? "9999"));

  if (operations.length === 0) return empty;
  return (
    <div className="space-y-6">
      <section aria-label="Cuenta corriente" className="rounded-[20px] bg-night p-6 text-white sm:p-8">
        <h2 className="text-xl tracking-tight">Cuenta corriente</h2>
        <dl className="mt-5 grid gap-6 sm:grid-cols-3">
          {([["A pagar", account.due], ["Pagado", account.paid], ["Falta", account.left]] as const).map(([label, value]) => (
            <div key={label}>
              <dt className="text-white/70">{label}</dt>
              <dd className="tnum mt-1 text-4xl font-medium tracking-[-0.04em]">{money(value, currency)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 space-y-1.5 border-t border-white/15 pt-5 text-white/80">
          <p>Pagos de clientes: {own ? "nos deben" : "le deben"} <strong className="tnum font-medium text-white">{money(account.clientsOwe, currency)}</strong></p>
          {next && <p>Próximo pago estimado: {longDate(next.payoutDate!)}, {money(payoutOf(next, ADVANCES)!.left, next.currency)} por el {vehicleName(next)}.</p>}
          {reviewing.length > 0 && <p>Esperando respuesta: {money(sum(reviewing), currency)}. Se suma a la cuenta cuando se aprueba.</p>}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Chips<Filter> label="Filtrar" hideLabel size="sm" value={filter} onValue={setFilter} options={FILTERS.map((f) => ({ value: f.value, label: `${f.label} ${operations.filter(f.test).length}` }))} />
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Buscar</span>
          <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-body" aria-hidden />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cliente, auto o patente" className="rounded-full pl-10" />
        </label>
      </div>

      {rows.length === 0 ? (
        <Empty title="No hay nada para mostrar">{query ? "Ninguna coincide con la búsqueda." : "Cuando haya autos en este estado, van a aparecer acá."}</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
          {rows.map((op) => <PledgeRow key={op.id} op={op} own={own} open={open === op.id} onToggle={() => setOpen(open === op.id ? null : op.id)} />)}
        </ul>
      )}
    </div>
  );
}

function PledgeRow({ op, own, open, onToggle }: { op: OperationView; own: boolean; open: boolean; onToggle(): void }) {
  const [answer, tone] = answerOf(op.status);
  const released = op.status === "liberada";
  const rejected = op.status === "rechazada";
  const payout = payoutOf(op, ADVANCES);
  const stage = STAGES.findIndex((s) => s === op.status);
  const when = rejected ? "" : released ? `Cobrado el ${longDate(op.releasedAt!)}` : op.payoutDate ? `${own ? "Cobrás" : "Cobra"} el ${longDate(op.payoutDate)}, estimado` : "Sin fecha de cobro todavía";
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={`detalle-${op.id}`} onClick={onToggle} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2.5 px-5 py-4 text-left transition-colors hover:bg-page md:grid-cols-[1.3fr_1fr_7rem_1.25rem] md:px-7">
        <span>
          <span className="block font-medium">{vehicleName(op)} {op.vehicle.year}</span>
          <span className="block text-sm text-body">{op.client.name} · {plate(op.vehicle.plate)}</span>
        </span>
        <span className="tnum text-right text-lg font-medium md:order-3">{money(op.amount, op.currency)}</span>
        <span className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 md:order-2 md:col-span-1">
          <Badge tone={tone}>{answer}</Badge>
          {when && <span className="text-sm text-body">{when}</span>}
        </span>
        <span className="col-span-full grid grid-cols-3 gap-3 border-t border-line pt-2.5 text-[15px] md:order-5 md:flex md:gap-10">
          {([["A pagar", payout?.due], ["Pagado", payout?.paid], ["Falta", payout?.left]] as const).map(([label, value]) => (
            <span key={label} className="md:flex md:gap-2">
              <span className="block text-sm text-body md:text-[15px]">{label}<span className="sr-only">: </span></span>
              <span className={cx("tnum block font-medium", label === "Falta" && !!value && "text-warn")}>{value === undefined ? "—" : money(value, op.currency)}</span>
            </span>
          ))}
        </span>
        <ChevronDown className={cx("hidden size-5 text-body transition-transform md:order-4 md:block", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id={`detalle-${op.id}`} className="border-t border-line bg-page px-5 py-6 md:px-7">
          <p className={cx("text-xl font-medium tracking-tight", released ? "text-ok" : rejected ? "text-bad" : "text-warn")}>
            {released ? (own ? "Podés entregar el auto" : "Ya puede entregar el auto") : rejected ? "Este crédito no avanza" : (own ? "Todavía no entregues el auto" : "Todavía no puede entregar el auto")}
          </p>
          {!released && !rejected && op.status !== "en_revision" && <p className="mt-1 text-body">{STATUS[op.status].dealer}</p>}
          {!rejected && (
            <ol className="mt-6 grid gap-3 md:grid-cols-6 md:gap-2">
              {STAGES.map((s, i) => {
                const done = i < stage || released;
                const current = i === stage && !released;
                return (
                  <li key={s} aria-current={current ? "step" : undefined} className={cx("flex items-center gap-3 text-sm md:block md:border-t-3 md:pt-3", done ? "md:border-ok-mark" : current ? "font-medium md:border-brand" : "text-body md:border-line")}>
                    <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-full md:mb-2", done ? "bg-ok-mark text-white" : current ? "bg-brand text-white" : "border border-ink/20 bg-white")}>
                      {done ? <Check className="size-4" aria-hidden /> : <span className="text-xs">{i + 1}</span>}
                    </span>
                    {STATUS[s].label}
                    <span className="sr-only">{done ? ", hecho" : current ? ", ahora" : ", falta"}</span>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[15px]">
            <p className="text-body">{op.code} · {op.advisor ? `Asesor: ${op.advisor.name}` : "Todavía sin asesor"}</p>
            <Link href={`/operaciones/${op.id}`} className="font-medium text-brand hover:underline">Ver todo el detalle</Link>
          </div>
        </div>
      )}
    </li>
  );
}
