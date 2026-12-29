"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { FundingSplit } from "@/components/operation/funding";
import { OperationsList } from "@/components/operation/operations-list";
import { QuoteFields } from "@/components/operation/quote-fields";
import { EMPTY_VEHICLE, toVehicle, VehicleFields, type VehicleDraft } from "@/components/operation/vehicle-fields";
import { usePlatform, type QuoteDraft } from "@/components/platform-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Empty, PageHeader, StatusBadge } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/form";
import { useFreshForm } from "@/components/use-fresh-form";
import { nameByCuit, vehiclePrice } from "@/lib/data/autofill-example";
import { quote } from "@/lib/domain/credit";
import { isOpen } from "@/lib/domain/pipeline";
import type { Currency } from "@/lib/domain/types";
import { isValidCuit, normalizeCuit } from "@/lib/domain/validation";
import { cx, exactMoney, longDate, money, percent } from "@/lib/format";
import { operationsFor, vehicleName, type OperationView } from "@/lib/selectors";

export function DealerOperationsScreen() {
  const { data, me } = usePlatform();
  const dealer = data.dealers.find((d) => d.id === me.dealerId);
  return (
    <>
      <PageHeader title="Operaciones" action={<ButtonLink href="/concesionaria/nueva">Nueva solicitud</ButtonLink>}>
        Los autos de {dealer?.name} que se están financiando.
      </PageHeader>
      <OperationsList operations={operationsFor(data, me)} />
    </>
  );
}

const total = (ops: OperationView[], currency: Currency) =>
  ops.filter((op) => op.currency === currency).reduce((sum, op) => sum + op.amount, 0);

function PayoutTable({ operations, released }: { operations: OperationView[]; released: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {operations.map((op) => (
        <li key={op.id} className="relative -mx-3 grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 px-3 py-4 hover:bg-page sm:grid-cols-[9rem_1fr_auto_10rem]">
          <span className="text-body">{longDate(released ? op.releasedAt! : op.payoutDate!)}</span>
          <span className="order-first col-span-2 sm:order-none sm:col-span-1">
            <Link href={`/operaciones/${op.id}`} className="font-medium after:absolute after:inset-0">
              {vehicleName(op)}
            </Link>
            <span className="block text-sm text-body">{op.client.name} · {op.code}</span>
          </span>
          <span className="hidden sm:block">{!released && <StatusBadge status={op.status} />}</span>
          <span className="tnum text-right text-lg font-medium">{money(op.amount, op.currency)}</span>
        </li>
      ))}
    </ul>
  );
}

export function DealerPayoutsScreen() {
  const { data, me } = usePlatform();
  const { settings } = data;
  const operations = operationsFor(data, me);
  const upcoming = operations.filter((op) => op.payoutDate && isOpen(op.status)).sort((a, b) => a.payoutDate!.localeCompare(b.payoutDate!));
  const received = operations.filter((op) => op.releasedAt).sort((a, b) => b.releasedAt!.localeCompare(a.releasedAt!));
  return (
    <>
      <PageHeader title="Cobros">Cuándo y cuánto te paga Plata en Mano por cada auto. Las fechas son estimadas hasta que se libera el dinero.</PageHeader>
      {upcoming.length + received.length === 0 ? (
        <Empty title="Todavía no hay cobros" action={<ButtonLink href="/concesionaria/nueva">Nueva solicitud</ButtonLink>}>
          Cuando se apruebe un crédito, vas a ver acá la fecha estimada de pago.
        </Empty>
      ) : (
        <div className="space-y-6">
          <section className="rounded-[20px] bg-night p-6 text-white sm:p-8">
            <h2 className="text-white/70">Vas a recibir</h2>
            <p className="mt-2 flex flex-wrap gap-x-12 gap-y-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">
              {settings.currencies.map((c) => <span key={c}>{money(total(upcoming, c), c)}</span>)}
            </p>
            {upcoming[0] && (
              <p className="mt-4 text-white/70">
                El próximo pago es el {longDate(upcoming[0].payoutDate!)}: {money(upcoming[0].amount, upcoming[0].currency)} por el {vehicleName(upcoming[0])}.
              </p>
            )}
          </section>
          {upcoming.length > 0 && <Card title="Próximos cobros"><PayoutTable operations={upcoming} released={false} /></Card>}
          {received.length > 0 && <Card title="Ya cobrados"><PayoutTable operations={received} released /></Card>}
        </div>
      )}
    </>
  );
}

const START: QuoteDraft = { type: "compra", currency: "USD", amount: null, vehicleValue: null, term: 12, clientType: "particular" };

export function DealerRequestScreen() {
  const { me } = usePlatform();
  const { version, onSent } = useFreshForm();
  return <DealerRequestForm key={`${me.id}-${version}`} onSent={onSent} />;
}

function DealerRequestForm({ onSent }: { onSent(): void }) {
  const { data, me, api, run } = usePlatform();
  const router = useRouter();
  const [draft, setDraft] = useState(START);
  const [vehicle, setVehicle] = useState(EMPTY_VEHICLE);
  const [client, setClient] = useState({ name: "", cuit: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const { settings } = data;
  const currency = settings.currencies.includes(draft.currency) ? draft.currency : settings.currencies[0];
  const term = draft.term !== null && settings.terms.includes(draft.term) ? draft.term : null;
  const current = { ...draft, currency, term };
  const table = data.dealerRates.find((r) => r.dealerId === me.dealerId)?.pricing[currency];
  const result = quote(current, settings, table);
  const ready = result.status === "automatica" || result.status === "evaluacion";

  const price = vehiclePrice(vehicle);
  const vehicleDone = !!vehicle.brand.trim() && !!vehicle.model.trim() && vehicle.year.length === 4;
  const personOf = (cuit: string) => nameByCuit(cuit) ?? (isValidCuit(cuit) ? (data.users.find((u) => u.cuit === normalizeCuit(cuit))?.name ?? null) : null);
  const person = personOf(client.cuit);
  const cuitDone = normalizeCuit(client.cuit).length >= 11;

  // Lo que ya escribieron a mano no se pisa: solo se completa lo vacío o lo que se había completado solo.
  function changeVehicle(next: VehicleDraft) {
    setVehicle(next);
    const nextPrice = vehiclePrice(next);
    if (nextPrice !== price && (draft.vehicleValue === null || draft.vehicleValue === price)) setDraft({ ...draft, vehicleValue: nextPrice });
  }
  function changeCuit(cuit: string) {
    const nextPerson = personOf(cuit);
    const name = nextPerson !== person && (!client.name.trim() || client.name === person) ? (nextPerson ?? "") : client.name;
    setClient({ ...client, cuit, name });
  }

  async function submit() {
    setBusy(true);
    const created = await run(
      () => api.createOperation(me.id, { ...current, vehicle: toVehicle(vehicle), dealerId: me.dealerId, client }),
      "Solicitud enviada. Un asesor la va a revisar.",
    );
    if (!created.ok) return setBusy(false);
    onSent();
    router.push(`/operaciones/${created.value.id}`);
  }

  return (
    <>
      <PageHeader title="Nueva solicitud">Cargá el auto y los datos de tu cliente. Al instante ves cuánto financia Plata en Mano y cuánto queda de anticipo.</PageHeader>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="grid items-start gap-6 lg:grid-cols-[1fr_400px]"
      >
        <div className="space-y-6">
          <Card title="El auto">
            <VehicleFields value={vehicle} onValue={changeVehicle} plateRequired={false} />
            <div aria-live="polite">
              {price !== null ? (
                <p className="mt-5 rounded-control bg-brand-soft px-4 py-3 text-[15px]">
                  Valor de referencia: <strong className="font-medium">{money(price, currency)}</strong>.{" "}
                  {draft.vehicleValue === price ? (
                    "Ya lo completamos abajo y lo podés cambiar."
                  ) : (
                    <button type="button" className="font-medium text-brand hover:underline" onClick={() => setDraft({ ...draft, vehicleValue: price })}>Usar este valor</button>
                  )}
                </p>
              ) : (
                vehicleDone && <p className="mt-5 text-[15px] text-body">No tenemos un valor de referencia para este auto. Cargalo abajo.</p>
              )}
            </div>
          </Card>
          <Card title="La financiación"><QuoteFields value={current} onValue={setDraft} /></Card>
          <Card title="Tu cliente">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Nombre completo o razón social">
                <Input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} />
              </Field>
              <Field label="CUIT o CUIL">
                <Input inputMode="numeric" value={client.cuit} onChange={(e) => changeCuit(e.target.value)} placeholder="20-12345678-9" />
              </Field>
              <Field label="Email">
                <Input type="email" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} />
              </Field>
              <Field label="Celular">
                <Input type="tel" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} />
              </Field>
            </div>
            <div aria-live="polite">
              {person ? (
                <p className="mt-5 rounded-control bg-ok-soft px-4 py-3 text-[15px] text-ok">Cliente: <strong className="font-medium">{person}</strong></p>
              ) : (
                cuitDone && (
                  <p className={cx("mt-5 text-[15px]", isValidCuit(client.cuit) ? "text-body" : "text-bad")}>
                    {isValidCuit(client.cuit) ? "No encontramos el nombre de este CUIT. Escribilo vos." : "Este CUIT no es válido. Revisá los números."}
                  </p>
                )
              )}
            </div>
          </Card>
        </div>
        <Card title="Cómo se paga el auto" className="lg:sticky lg:top-24">
          <div aria-live="polite">
            {ready ? (
              <>
                <p className="text-body">Tu cliente paga {current.term === 1 ? "1 cuota de" : `${current.term} cuotas de`}</p>
                <p className="tnum mt-1 mb-6 text-5xl font-medium tracking-[-0.04em]">{exactMoney(result.installment, currency)}</p>
                <FundingSplit large value={current.vehicleValue!} amount={current.amount!} currency={currency} />
                {result.openingFee + result.installmentFee > 0 && <p className="mt-2 text-sm text-body">La cuota ya incluye los gastos.</p>}
                {result.status === "evaluacion" && (
                  <p className="mt-4 rounded-control bg-warn-soft px-4 py-3 text-sm text-warn">
                    Supera el {percent(settings.autoLtv)} del valor del auto. Lo tiene que evaluar un asesor y puede aprobar un monto menor.
                  </p>
                )}
              </>
            ) : result.status === "excede" ? (
              <p className="rounded-control bg-bad-soft px-4 py-3 text-bad">Para este auto financiamos hasta {money(result.maxAmount, currency)}.</p>
            ) : (
              <p className="text-body">Completá el valor del auto y el monto a financiar para ver el anticipo y la cuota.</p>
            )}
          </div>
          <Button type="submit" size="lg" className="mt-7 w-full" disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud"}</Button>
        </Card>
      </form>
    </>
  );
}
