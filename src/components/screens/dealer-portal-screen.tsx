"use client";

import { Check, ChevronDown, Eye, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { EMPTY_VEHICLE, toVehicle } from "@/components/operation/vehicle-fields";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Badge, Card, Empty } from "@/components/ui/display";
import { Chips, Field, Input, MoneyInput } from "@/components/ui/form";
import { quote } from "@/lib/domain/credit";
import { isOpen, STAGES, STATUS, type Tone } from "@/lib/domain/pipeline";
import type { ClientType, OperationStatus } from "@/lib/domain/types";
import { cx, exactMoney, longDate, money, percent, plate, SYMBOL } from "@/lib/format";
import { CLIENT_TYPES } from "@/lib/roles";
import { matches, operationsFor, vehicleName, type OperationView } from "@/lib/selectors";

/*
 * Propuesta para la concesionaria: todo en dos pestañas. Convive con las pantallas
 * actuales hasta decidir dónde va cada cosa.
 */

type Tab = "cotizar" | "prendas";
const DISCLAIMER = "Cuotas orientativas. La aprobación está sujeta a evaluación crediticia y a la documentación.";

export function DealerPortalScreen() {
  const { data, me } = usePlatform();
  const [tab, setTab] = useState<Tab>("cotizar");
  const [version, setVersion] = useState(0);
  const operations = operationsFor(data, me);
  const dealer = data.dealers.find((d) => d.id === me.dealerId);

  return (
    <>
      <header className="mb-8">
        <p className="mb-4 text-body">{dealer?.name}</p>
        <div role="group" aria-label="Secciones" className="flex gap-7 border-b border-line">
          {([["cotizar", "Cotizar"], ["prendas", `Prendas ${operations.filter((op) => isOpen(op.status)).length}`]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
              className={cx("-mb-px border-b-2 pb-3 text-2xl font-medium tracking-tight transition-colors sm:text-3xl", tab === value ? "border-brand text-ink" : "border-transparent text-body hover:text-ink")}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      {/* Se oculta en vez de quitarse: al volver, la cotización sigue como estaba. */}
      <div hidden={tab !== "cotizar"}>
        <QuotePanel
          key={version}
          onSent={() => {
            setVersion(version + 1);
            setTab("prendas");
            window.scrollTo(0, 0);
          }}
        />
      </div>
      {tab === "prendas" && <PledgesPanel operations={operations} onQuote={() => setTab("cotizar")} />}
    </>
  );
}

/* ---------- Cotizar ---------- */

function QuotePanel({ onSent }: { onSent(): void }) {
  const { data, me, api, run } = usePlatform();
  const { settings } = data;
  const currency = settings.currencies[0];
  const [vehicle, setVehicle] = useState(EMPTY_VEHICLE);
  const [vehicleValue, setVehicleValue] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [chosen, setChosen] = useState(12);
  const [step, setStep] = useState<"cotizar" | "pedir">("cotizar");
  const [showing, setShowing] = useState(false);
  const [client, setClient] = useState({ name: "", cuit: "", email: "", phone: "" });
  const [clientType, setClientType] = useState<ClientType>("particular");
  const [busy, setBusy] = useState(false);

  const term = settings.terms.includes(chosen) ? chosen : settings.terms[settings.terms.length - 1];
  const table = data.dealerRates.find((r) => r.dealerId === me.dealerId)?.pricing[currency];
  const quoteFor = (months: number) => quote({ currency, amount, vehicleValue, term: months }, settings, table);
  const result = quoteFor(term);
  const ready = result.status === "automatica" || result.status === "evaluacion";
  const options = settings.terms.map((months) => ({ term: months, installment: quoteFor(months).installment }));
  const car = [vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ");

  async function send() {
    setBusy(true);
    const sent = await run(
      () => api.createOperation(me.id, { type: "compra", currency, amount, vehicleValue, term, clientType, vehicle: toVehicle(vehicle), dealerId: me.dealerId, client }),
      "Pedido enviado. Lo estamos mirando.",
    );
    if (sent.ok) return onSent();
    setBusy(false);
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && step === "pedir") void send();
      }}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]"
    >
      <div className="space-y-6">
        <Card title="El auto y el monto">
          <div className="grid grid-cols-2 gap-5">
            <Field label="Marca"><Input value={vehicle.brand} onChange={(e) => setVehicle({ ...vehicle, brand: e.target.value })} placeholder="Toyota" /></Field>
            <Field label="Modelo"><Input value={vehicle.model} onChange={(e) => setVehicle({ ...vehicle, model: e.target.value })} placeholder="Corolla XEi" /></Field>
            <Field label="Año"><Input inputMode="numeric" maxLength={4} value={vehicle.year} onChange={(e) => setVehicle({ ...vehicle, year: e.target.value.replace(/\D/g, "") })} placeholder="2021" /></Field>
            <Field label="Patente"><Input maxLength={9} value={vehicle.plate} onChange={(e) => setVehicle({ ...vehicle, plate: e.target.value.toUpperCase() })} placeholder="AB123CD" /></Field>
            <Field label="Cuánto vale" className="max-sm:col-span-2"><MoneyInput prefix={SYMBOL[currency]} value={vehicleValue} onValue={setVehicleValue} placeholder="20.000" /></Field>
            <Field label="Cuánto necesita" className="max-sm:col-span-2"><MoneyInput prefix={SYMBOL[currency]} value={amount} onValue={setAmount} placeholder="8.000" /></Field>
          </div>
          {result.autoAmount > 0 && (
            <p className="mt-4 text-sm text-body">
              Para este auto, hasta{" "}
              <button type="button" className="font-medium text-brand hover:underline" onClick={() => setAmount(result.autoAmount)}>{money(result.autoAmount, currency)}</button>
              {result.maxAmount > result.autoAmount && <>, o hasta {money(result.maxAmount, currency)} si lo evalúa un asesor</>}.
            </p>
          )}
        </Card>
        {ready && step === "pedir" && (
          <Card title="Tu cliente">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Nombre o razón social"><Input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} /></Field>
              <Field label="CUIT o CUIL"><Input inputMode="numeric" value={client.cuit} onChange={(e) => setClient({ ...client, cuit: e.target.value })} placeholder="20-12345678-9" /></Field>
              <Field label="Celular"><Input type="tel" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} /></Field>
              <Field label="Email"><Input type="email" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} /></Field>
            </div>
            <div className="mt-5">
              <Chips<ClientType> label="Tipo de cliente" size="sm" value={clientType} onValue={setClientType} options={(Object.keys(CLIENT_TYPES) as ClientType[]).map((value) => ({ value, label: CLIENT_TYPES[value] }))} />
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button type="submit" size="lg" disabled={busy}>{busy ? "Enviando…" : "Enviar pedido"}</Button>
              <Button size="lg" variant="ghost" onClick={() => setStep("cotizar")}>Cancelar</Button>
            </div>
          </Card>
        )}
      </div>

      <Card className="lg:sticky lg:top-24">
        {ready ? (
          <>
            <div aria-live="polite">
              <p className="text-body">{term === 1 ? "1 cuota de" : `${term} cuotas de`}</p>
              <p className="tnum mt-1 text-5xl font-medium tracking-[-0.04em]">{exactMoney(result.installment, currency)}</p>
              <p className="mt-3 text-body">
                Total a devolver <strong className="font-medium text-ink">{exactMoney(result.installment * term, currency)}</strong>
                {result.openingFee + result.installmentFee > 0 && ", con gastos incluidos"}
              </p>
              {result.status === "evaluacion" && (
                <p className="mt-4 rounded-control bg-warn-soft px-4 py-3 text-sm text-warn">Supera el {percent(settings.autoLtv)} del valor del auto: lo tiene que evaluar un asesor.</p>
              )}
            </div>
            <fieldset className="mt-6">
              <legend className="mb-2.5 text-sm font-medium text-body">Elegí en cuántas cuotas</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {options.map((option) => (
                  <label key={option.term} className="cursor-pointer">
                    <input type="radio" name="plazo" className="peer sr-only" checked={option.term === term} onChange={() => setChosen(option.term)} />
                    <span className="block rounded-control border border-line px-4 py-3 transition-colors hover:border-ink/30 peer-checked:border-brand peer-checked:bg-brand-soft peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                      <span className="block text-sm text-body">{option.term === 1 ? "1 cuota" : `${option.term} cuotas`}</span>
                      <span className="tnum block text-lg font-medium">{exactMoney(option.installment, currency)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-6 flex flex-wrap gap-3">
              {step === "cotizar" && <Button size="lg" onClick={() => setStep("pedir")}>Pedir este crédito</Button>}
              <Button size="lg" variant="outline" onClick={() => setShowing(true)}><Eye aria-hidden />Modo cliente</Button>
            </div>
            <p className="mt-5 text-sm text-body">{DISCLAIMER}</p>
          </>
        ) : result.status === "excede" ? (
          <p role="alert" className="rounded-control bg-bad-soft px-4 py-3 text-bad">Para este auto financiamos hasta {money(result.maxAmount, currency)}.</p>
        ) : (
          <div className="py-10 text-center">
            <h2 className="text-xl tracking-tight">Acá ves todas las cuotas</h2>
            <p className="mx-auto mt-2 max-w-[36ch] text-body">Completá cuánto vale el auto y cuánto necesita tu cliente.</p>
          </div>
        )}
      </Card>
      {showing && ready && (
        <ClientMode onClose={() => setShowing(false)} car={car} amount={money(amount!, currency)} term={term} onTerm={setChosen}
          options={options.map((option) => ({ term: option.term, installment: exactMoney(option.installment, currency) }))} />
      )}
    </form>
  );
}

/** Lo único que ve el cliente cuando el vendedor le muestra la pantalla: monto, plazo y cuota. */
function ClientMode({ car, amount, term, options, onTerm, onClose }: {
  car: string;
  amount: string;
  term: number;
  options: { term: number; installment: string }[];
  onTerm(term: number): void;
  onClose(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Cotización para el cliente"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-[calc(100dvh/var(--zoom,1))] max-h-none w-full max-w-none overflow-y-auto bg-page text-ink"
    >
      <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="mb-10 flex items-center justify-between gap-4">
          <Logo className="h-10 w-auto" />
          <Button size="sm" variant="ghost" onClick={onClose}><X aria-hidden />Salir</Button>
        </div>
        {car && <p className="text-lg text-body">{car}</p>}
        <h2 className="mt-1 text-4xl tracking-[-0.04em] sm:text-6xl">Te prestamos {amount}</h2>
        <p className="mt-8 mb-4 text-lg text-body">Elegí la cuota que te quede cómoda</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {options.map((option) => (
            <button
              key={option.term}
              type="button"
              aria-pressed={option.term === term}
              onClick={() => onTerm(option.term)}
              className={cx("rounded-card border p-4 text-left transition-colors sm:p-5", option.term === term ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-ink/30")}
            >
              <span className={cx("block", option.term === term ? "text-white/80" : "text-body")}>{option.term === 1 ? "1 cuota" : `${option.term} cuotas`}</span>
              <span className="tnum mt-1 block text-xl font-medium tracking-tight sm:text-3xl">{option.installment}</span>
            </button>
          ))}
        </div>
        <p className="mt-8 text-sm text-body">{DISCLAIMER}</p>
      </div>
    </dialog>
  );
}

/* ---------- Prendas ---------- */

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

function PledgesPanel({ operations, onQuote }: { operations: OperationView[]; onQuote(): void }) {
  const { settings } = usePlatform().data;
  const [filter, setFilter] = useState<Filter>("curso");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const currency = settings.currencies[0];
  const upcoming = operations.filter((op) => op.payoutDate && isOpen(op.status)).sort((a, b) => a.payoutDate!.localeCompare(b.payoutDate!));
  const received = operations.filter((op) => op.status === "liberada");
  const reviewing = operations.filter((op) => op.status === "en_revision");
  const test = FILTERS.find((f) => f.value === filter)!.test;
  const rows = operations.filter((op) => test(op) && matches(op, query));
  // En curso, primero lo que se cobra antes.
  if (filter === "curso") rows.sort((a, b) => (a.payoutDate ?? "9999").localeCompare(b.payoutDate ?? "9999"));

  if (operations.length === 0) {
    return <Empty title="Todavía no hay prendas" action={<Button onClick={onQuote}>Cotizar un auto</Button>}>Cuando pidas un crédito, vas a seguirlo desde acá.</Empty>;
  }
  return (
    <div className="space-y-6">
      <section aria-label="Cuenta corriente" className="rounded-[20px] bg-night p-6 text-white sm:p-8">
        <dl className="grid gap-6 sm:grid-cols-3">
          <div>
            <dt className="text-white/70">Vas a cobrar</dt>
            <dd className="tnum mt-1 text-4xl font-medium tracking-[-0.04em]">{money(sum(upcoming), currency)}</dd>
          </div>
          <div>
            <dt className="text-white/70">Ya cobraste</dt>
            <dd className="tnum mt-1 text-4xl font-medium tracking-[-0.04em]">{money(sum(received), currency)}</dd>
          </div>
          <div>
            <dt className="text-white/70">Esperando respuesta</dt>
            <dd className="tnum mt-1 text-4xl font-medium tracking-[-0.04em]">{money(sum(reviewing), currency)}</dd>
          </div>
        </dl>
        {upcoming[0] && (
          <p className="mt-6 border-t border-white/15 pt-5 text-white/80">
            Próximo cobro estimado: {longDate(upcoming[0].payoutDate!)}, {money(upcoming[0].amount, upcoming[0].currency)} por el {vehicleName(upcoming[0])}.
          </p>
        )}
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
          {rows.map((op) => <PledgeRow key={op.id} op={op} open={open === op.id} onToggle={() => setOpen(open === op.id ? null : op.id)} />)}
        </ul>
      )}
    </div>
  );
}

function PledgeRow({ op, open, onToggle }: { op: OperationView; open: boolean; onToggle(): void }) {
  const [answer, tone] = answerOf(op.status);
  const released = op.status === "liberada";
  const rejected = op.status === "rechazada";
  const stage = STAGES.findIndex((s) => s === op.status);
  const when = rejected ? "" : released ? `Cobrado el ${longDate(op.releasedAt!)}` : op.payoutDate ? `Cobrás el ${longDate(op.payoutDate)}, estimado` : "Sin fecha de cobro todavía";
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
        <ChevronDown className={cx("hidden size-5 text-body transition-transform md:order-4 md:block", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id={`detalle-${op.id}`} className="border-t border-line bg-page px-5 py-6 md:px-7">
          <p className={cx("text-xl font-medium tracking-tight", released ? "text-ok" : rejected ? "text-bad" : "text-warn")}>
            {released ? "Podés entregar el auto" : rejected ? "Este crédito no avanza" : "Todavía no entregues el auto"}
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
