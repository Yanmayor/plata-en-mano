"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { findClientName } from "@/app/(plataforma)/actions";
import { CuitSearch } from "@/components/operation/cuit-search";
import { FormSection } from "@/components/operation/form-section";
import { FundingSplit } from "@/components/operation/funding";
import { QuoteFields, VehicleValueField } from "@/components/operation/quote-fields";
import { PlateSearch } from "@/components/operation/plate-search";
import { CarFields, EMPTY_VEHICLE, toVehicle, type VehicleDraft } from "@/components/operation/vehicle-fields";
import { usePlatform, type QuoteDraft } from "@/components/platform-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Empty, PageHeader, StatusBadge } from "@/components/ui/display";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { useFreshForm } from "@/components/use-fresh-form";
import { vehiclePrice } from "@/lib/data/autofill-example";
import { findVehicle, PLATE_AUTOFILL, type FoundVehicle } from "@/lib/data/vehicle-lookup";
import { quote } from "@/lib/domain/credit";
import { termNeedsApproval } from "@/lib/domain/dealer-request";
import { isOpen } from "@/lib/domain/pipeline";
import type { Currency } from "@/lib/domain/types";
import { requestErrors, sameName, sameVehicle, type RequestDraft, type RequestErrors } from "@/lib/domain/request-check";
import { isValidDni, isValidIdentity, isValidPlate, normalizeCuit, normalizePlate, samePerson, storedIdentity } from "@/lib/domain/validation";
import { cuit as showCuit, exactMoney, longDate, money, percent, plate as showPlate } from "@/lib/format";
import { CLIENT_TYPES } from "@/lib/roles";
import { operationsFor, vehicleName, type OperationView } from "@/lib/selectors";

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
          <span className="hidden sm:block">{!released && <StatusBadge op={op} />}</span>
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
        <Empty title="Todavía no hay cobros" action={<ButtonLink href="/concesionaria/nueva">Nuevo pedido</ButtonLink>}>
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

/** Lo cargado no coincide con lo que figura. Avisa, pero no lo cambia solo. */
function Mismatch({ children, action, onUse }: { children: ReactNode; action: string; onUse(): void }) {
  return (
    <div className="mt-3 rounded-control bg-warn-soft px-4 py-2.5 text-[15px] text-warn">
      <p>{children}</p>
      <button type="button" className="mt-1.5 font-medium underline" onClick={onUse}>{action}</button>
    </div>
  );
}

/** Lo que se completó solo, en una línea. Al editarlo vuelven los campos. */
function Matched({ text, check, onEdit }: { text: string; check: string; onEdit(from: HTMLElement): void }) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-ok-soft px-4 py-2.5 text-[15px] text-ok">
      <strong className="flex items-center gap-1.5 font-medium">{text} <Check className="size-4.5 shrink-0" aria-label={check} /></strong>
      <button type="button" className="text-[13px] font-medium text-brand hover:underline" onClick={(e) => onEdit(e.currentTarget)}>¿No coincide? editar</button>
    </p>
  );
}

type Lookup = { status: "nada" | "buscando" | "desconocida" | "falla" } | { status: "encontrada"; found: FoundVehicle };

/** El valor que se sugiere: el de la patente vale mientras sea el mismo auto. null: se carga a mano. */
const referenceOf = (vehicle: VehicleDraft, found: FoundVehicle | null) => (!PLATE_AUTOFILL ? null : found && sameVehicle(vehicle, found) ? found.value : vehiclePrice(vehicle));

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
  const [lookup, setLookup] = useState<Lookup>({ status: "nada" });
  const [editingCar, setEditingCar] = useState(false);
  const [editingValue, setEditingValue] = useState(false);
  // Con la carga a mano la patente no completa nada: solo sirve para saber si el valor queda a confirmar.
  const [plateValue, setPlateValue] = useState<number | null>(null);
  const lastSearch = useRef(0);
  const [person, setPerson] = useState<string | null>(null);
  const [nameSearch, setNameSearch] = useState<"nada" | "buscando" | "encontrado" | "desconocido" | "falla">("nada");
  const lastName = useRef(0);
  const [editingName, setEditingName] = useState(false);
  const [client, setClient] = useState({ name: "", cuit: "", email: "", phone: "", profession: "" });
  // Un error se muestra al salir del campo. Los vacíos, recién al querer enviar.
  const [touched, setTouched] = useState<string[]>([]);
  const [attempted, setAttempted] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  // La sección en la que se está trabajando. Las demás se cierran si están completas.
  const [active, setActive] = useState<string | null>("auto");
  const clicking = useRef(false);
  const { settings } = data;
  const currency = settings.currencies.includes(draft.currency) ? draft.currency : settings.currencies[0];
  const term = draft.term !== null && settings.terms.includes(draft.term) ? draft.term : null;
  const current = { ...draft, currency, term };
  const table = data.dealerRates.find((r) => r.dealerId === me.dealerId)?.pricing[currency];
  const result = quote(current, settings, table);
  const ready = result.status === "automatica" || result.status === "evaluacion";

  const plated = lookup.status === "encontrada" ? lookup.found : null;
  const searching = lookup.status === "buscando";
  const price = referenceOf(vehicle, plated);
  const vehicleDone = !!vehicle.brand.trim() && !!vehicle.model.trim() && vehicle.year.length === 4;

  const request: RequestDraft = { ...vehicle, ...client, amount: draft.amount, vehicleValue: draft.vehicleValue, term };
  // El servidor hace el mismo control al recibirla: acá solo se avisa.
  const reference = plated?.value ?? plateValue ?? vehiclePrice(vehicle);
  const valueToConfirm = !searching && reference !== null && !!draft.vehicleValue && draft.vehicleValue !== reference;
  const errors = requestErrors(request, data.now);
  if (result.status === "excede") errors.amount = `Para este auto financiamos hasta ${money(result.maxAmount, currency)}.`;
  const shown = Object.fromEntries(
    Object.entries(errors).filter(([key]) => attempted || (touched.includes(key) && !!request[key as keyof RequestDraft]) || (key === "cuit" && normalizeCuit(client.cuit).length >= 11)),
  ) as RequestErrors;
  const pending = Object.keys(errors).length;
  const wrongName = !!person && client.name.trim().length >= 3 && !sameName(client.name, person);
  const nameLocked = !!person && client.name === person && !editingName;
  const wrongVehicle = !!plated && !sameVehicle(vehicle, plated);
  const carMatches = !!plated && !wrongVehicle;
  // En gris mientras sea el de referencia y nadie haya pedido proponer otro.
  const valueLocked = (searching || carMatches) && !editingValue && price !== null && draft.vehicleValue === price;

  // Con un dato mal, o que no coincide con lo que figura, la sección no está completa.
  const carDone = !searching && !wrongVehicle && !errors.plate && !errors.brand && !errors.model && !errors.year && !errors.vehicleValue;
  const clientDone = nameSearch !== "buscando" && !wrongName && !errors.cuit && !errors.name && !errors.email && !errors.phone;

  function workOn(target: EventTarget) {
    const section = target instanceof Element ? target.closest<HTMLElement>("[data-section]")?.dataset.section : null;
    if (section) setActive(section);
  }
  function reopen(from: HTMLElement, section: "auto" | "cliente") {
    const form = from.closest("form");
    flushSync(() => {
      setActive(section);
      if (section === "auto") setEditingCar(true);
      else setEditingName(true);
    });
    form?.querySelector<HTMLInputElement>(`input[name="${section === "auto" ? "plate" : "cuit"}"]`)?.focus();
  }
  /** Cierra la sección y pasa a lo siguiente que falte. */
  function finish(from: HTMLElement) {
    const form = from.closest("form");
    flushSync(() => setActive(null));
    (form?.querySelector<HTMLInputElement>('input[name="cuit"]') ?? form?.querySelector<HTMLInputElement>('input[name="amount"]'))?.focus();
  }

  // Lo que ya escribieron a mano no se pisa: solo se completa lo vacío o lo que se había completado solo.
  async function changePlate(plate: string) {
    if (normalizePlate(plate) === normalizePlate(vehicle.plate)) return setVehicle({ ...vehicle, plate });
    // Con otra patente, lo que había completado la anterior ya no corresponde.
    const filled = !!plated && vehicle.brand === plated.brand && vehicle.model === plated.model && vehicle.year === String(plated.year);
    const next = filled ? { ...EMPTY_VEHICLE, plate } : { ...vehicle, plate };
    const oldPrice = filled ? null : price;
    setVehicle(next);
    setEditingCar(false);
    setEditingValue(false);
    if (filled && price !== null) setDraft((d) => (d.vehicleValue === price ? { ...d, vehicleValue: null } : d));

    const search = ++lastSearch.current;
    if (!PLATE_AUTOFILL) {
      setPlateValue(null);
      const found = isValidPlate(plate) ? await findVehicle(normalizePlate(plate)).catch(() => null) : null;
      if (search === lastSearch.current) setPlateValue(found?.value ?? null);
      return;
    }
    if (!isValidPlate(plate)) return setLookup({ status: "nada" });
    setLookup({ status: "buscando" });
    const answer = await findVehicle(normalizePlate(plate)).then<Lookup, Lookup>(
      (found) => (found ? { status: "encontrada", found } : { status: "desconocida" }),
      () => ({ status: "falla" }),
    );
    // Si mientras tanto cambiaron la patente, esta respuesta ya no sirve.
    if (search !== lastSearch.current) return;
    setLookup(answer);
    if (answer.status !== "encontrada") return;
    const { brand, model, year, value } = answer.found;
    const empty = !next.brand.trim() && !next.model.trim() && !next.year;
    if (empty) setVehicle((v) => ({ ...v, brand, model, year: String(year) }));
    if (empty || sameVehicle(next, answer.found)) {
      setDraft((d) => (d.vehicleValue === null || d.vehicleValue === oldPrice ? { ...d, vehicleValue: value } : d));
    }
  }
  function changeVehicle(next: VehicleDraft) {
    setVehicle(next);
    const nextPrice = referenceOf(next, plated);
    if (nextPrice !== price && (draft.vehicleValue === null || draft.vehicleValue === price)) setDraft({ ...draft, vehicleValue: nextPrice });
  }
  function editCar(from: HTMLElement) {
    const form = from.closest("form");
    // Las cajas recién aparecen al pintar.
    flushSync(() => setEditingCar(true));
    form?.querySelector<HTMLInputElement>('input[name="brand"]')?.focus();
  }
  function editValue(from: HTMLElement) {
    setEditingValue(true);
    from.closest("form")?.querySelector<HTMLInputElement>('input[name="vehicleValue"]')?.focus();
  }
  function editName(from: HTMLElement) {
    const form = from.closest("form");
    flushSync(() => setEditingName(true));
    form?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
  }
  async function changeCuit(cuit: string) {
    if (normalizeCuit(cuit) === normalizeCuit(client.cuit)) return setClient({ ...client, cuit });
    // Con otro CUIT, el nombre que se había completado solo ya no corresponde.
    setClient({ ...client, cuit, name: client.name === person ? "" : client.name });
    setPerson(null);
    setEditingName(false);

    const search = ++lastName.current;
    if (!isValidIdentity(cuit)) return setNameSearch("nada");
    const known = data.users.find((u) => u.cuit && samePerson(u.cuit, storedIdentity(cuit)))?.name ?? null;
    // Con el DNI no se consulta afuera: solo se reconoce a quien ya es cliente.
    if (!isValidDni(cuit)) setNameSearch("buscando");
    const answer = isValidDni(cuit) ? { ok: true as const, value: null } : await findClientName(cuit).catch(() => ({ ok: false as const }));
    // Si mientras tanto cambiaron el CUIT, esta respuesta ya no sirve.
    if (search !== lastName.current) return;
    const found = (answer.ok && answer.value) || known;
    if (!found && isValidDni(cuit)) return setNameSearch("nada");
    setNameSearch(found ? "encontrado" : answer.ok ? "desconocido" : "falla");
    if (!found) return;
    setPerson(found);
    setClient((c) => (!c.name.trim() || sameName(c.name, found) ? { ...c, name: found } : c));
  }
  /** "mARTIN qUIROGA" coincide con el CUIT: queda escrito como figura ahí. */
  function tidyName() {
    if (person && sameName(client.name, person)) setClient({ ...client, name: person });
  }

  function review(form: HTMLFormElement) {
    setAttempted(true);
    tidyName();
    if (!pending) return setReviewing(true);
    // Lleva al primero que haya que corregir, en el orden de la pantalla.
    [...form.querySelectorAll<HTMLInputElement>("input[name]")].find((input) => input.name in errors)?.focus();
  }

  async function submit() {
    const created = await run(
      () => api.createOperation(me.id, { ...current, vehicle: toVehicle(vehicle), dealerId: me.dealerId, client }),
      "Solicitud enviada. Un asesor la va a revisar.",
    );
    if (!created.ok) return;
    onSent();
    router.push(`/operaciones/${created.value.id}`);
  }

  return (
    <>
      <PageHeader compact title="Nuevo pedido">Cargá el auto y los datos de tu cliente y cotizá al instante.</PageHeader>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          review(event.currentTarget);
        }}
        onBlur={(event) => {
          const name = event.target instanceof HTMLInputElement ? event.target.name : "";
          if (name === "name") tidyName();
          if (name in request && !touched.includes(name)) setTouched([...touched, name]);
        }}
        // Al hacer clic se espera a que termine: si la sección de arriba se cierra antes, el clic cae en otro lado.
        onMouseDown={() => { clicking.current = true; }}
        onKeyDown={() => { clicking.current = false; }}
        onClickCapture={(event) => {
          clicking.current = false;
          workOn(event.target);
        }}
        onFocus={(event) => {
          if (!clicking.current) workOn(event.target);
        }}
        className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_27rem] xl:grid-cols-[minmax(0,1fr)_30rem] lg:grid-rows-[auto_1fr]"
      >
        <div className="space-y-4">
          <FormSection
            name="auto"
            title="Auto"
            summary={`${vehicle.brand.trim()} ${vehicle.model.trim()} ${vehicle.year} · ${money(draft.vehicleValue ?? 0, currency)}`}
            note={valueToConfirm && "Valor pendiente de confirmación"}
            done={carDone}
            open={active === "auto"}
            onEdit={(from) => reopen(from, "auto")}
            onDone={finish}
          >
            <PlateSearch value={vehicle.plate} onValue={changePlate} error={shown.plate} searching={searching} hint={PLATE_AUTOFILL ? "Completamos el auto y su valor por vos. Dejala vacía si es un 0 km." : "Dejala vacía si es un 0 km."} />
            <div aria-live="polite">
              {searching && <p className="mt-3 text-[15px] text-body">Buscando la patente…</p>}
              {(lookup.status === "desconocida" || lookup.status === "falla") && (
                <p className="mt-3 rounded-control bg-warn-soft px-4 py-2.5 text-[15px] text-warn">
                  {lookup.status === "desconocida" ? "No encontramos esta patente, cargá los datos a mano." : "No pudimos buscar la patente. Cargá los datos a mano."}
                </p>
              )}
              {plated && (wrongVehicle ? (
                <Mismatch
                  action="Usar estos datos"
                  onUse={() => {
                    setEditingCar(false);
                    changeVehicle({ plate: vehicle.plate, brand: plated.brand, model: plated.model, year: String(plated.year) });
                  }}
                >
                  Esa patente figura como <strong className="font-medium">{plated.brand} {plated.model} {plated.year}</strong> y no coincide con lo que cargaste.
                </Mismatch>
              ) : (
                !editingCar && <Matched text={`${plated.brand} ${plated.model} ${plated.year}`} check="coincide con la patente" onEdit={editCar} />
              ))}
            </div>
            {!(carMatches && !editingCar) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <CarFields value={vehicle} onValue={changeVehicle} errors={shown} locked={searching} />
              </div>
            )}
            <div className="mt-4">
              <VehicleValueField
                label="Valor del vehículo"
                value={current}
                onValue={setDraft}
                error={shown.vehicleValue}
                locked={valueLocked}
                centered
                note={
                  valueLocked ? (
                      <>
                        Es el valor de referencia de la patente.{" "}
                        <button type="button" className="font-medium text-brand hover:underline" onClick={(e) => editValue(e.currentTarget)}>Proponer otro valor</button>
                      </>
                    ) : (
                      valueToConfirm && <p className="rounded-control bg-warn-soft px-4 py-3 text-[15px] text-warn">Este valor queda pendiente de confirmación de Plata en Mano.</p>
                    )
                }
              />
            </div>
            <div aria-live="polite">
              {price !== null && draft.vehicleValue !== price && (
                <p className="mt-3 rounded-control bg-brand-soft px-4 py-2.5 text-[15px]">
                  Valor de referencia: <strong className="font-medium">{money(price, currency)}</strong>.{" "}
                  <button type="button" className="font-medium text-brand hover:underline" onClick={() => { setEditingValue(false); setDraft({ ...draft, vehicleValue: price }); }}>Usar este valor</button>
                </p>
              )}
              {PLATE_AUTOFILL && price === null && vehicleDone && !searching && !draft.vehicleValue && (
                <p className="mt-3 text-[15px] text-body">No tenemos un valor de referencia para este auto. Cargalo vos.</p>
              )}
            </div>
          </FormSection>
          <FormSection
            name="cliente"
            title="Cliente"
            summary={`${client.name.trim()} · ${showCuit(storedIdentity(client.cuit))}`}
            done={clientDone}
            open={active === "cliente"}
            onEdit={(from) => reopen(from, "cliente")}
            onDone={finish}
          >
            <CuitSearch value={client.cuit} onValue={changeCuit} error={shown.cuit} searching={nameSearch === "buscando"} />
            <div aria-live="polite">
              {person && wrongName ? (
                <Mismatch action="Usar este nombre" onUse={() => { setEditingName(false); setClient({ ...client, name: person }); }}>
                  Ese {isValidDni(client.cuit) ? "DNI" : "CUIT"} figura a nombre de <strong className="font-medium">{person}</strong> y no coincide con el nombre que escribiste.
                </Mismatch>
              ) : nameLocked ? (
                <Matched text={client.name} check="coincide con el CUIT" onEdit={editName} />
              ) : person ? (
                <p className="mt-3 rounded-control bg-ok-soft px-4 py-2.5 text-[15px] text-ok">Cliente: <strong className="font-medium">{person}</strong></p>
              ) : (
                nameSearch !== "nada" && (
                  <p className="mt-3 text-[15px] text-body">
                    {nameSearch === "buscando"
                      ? "Buscando el nombre…"
                      : nameSearch === "falla"
                        ? "No pudimos buscar el nombre. Escribilo vos."
                        : "No encontramos ese CUIT. Escribí el nombre vos."}
                  </p>
                )
              )}
            </div>
            {!nameLocked && (
              <Field label="Nombre completo" error={shown.name} className="mt-4">
                <Input name="name" aria-invalid={!!shown.name} value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} />
              </Field>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Email" error={shown.email}>
                <Input name="email" aria-invalid={!!shown.email} type="email" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} />
              </Field>
              <Field label="Celular" error={shown.phone}>
                <Input name="phone" aria-invalid={!!shown.phone} type="tel" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} />
              </Field>
              <Field label="Profesión (opcional)" className="sm:col-span-2">
                <Input name="profession" maxLength={80} value={client.profession} onChange={(e) => setClient({ ...client, profession: e.target.value })} placeholder="Docente, comerciante…" />
              </Field>
            </div>
          </FormSection>
        </div>
        <div data-section="credito" className="lg:col-start-2 lg:row-span-2">
          <Card compact title="Crédito"><QuoteFields compact value={current} onValue={setDraft} errors={shown} companies={false} /></Card>
        </div>
        {/* En computadora va debajo de Auto y Cliente, que se achican al completarse. */}
        <div data-section="pago" className="lg:col-start-1 lg:row-start-2">
          <Card compact title="Cómo se paga el auto">
            <div aria-live="polite">
              {ready ? (
                <>
                  <p className="text-body">Tu cliente paga {current.term === 1 ? "1 cuota de" : `${current.term} cuotas de`}</p>
                  <p className="tnum mt-1 mb-6 text-5xl font-medium tracking-[-0.04em]">{exactMoney(result.installment, currency)}</p>
                  <FundingSplit large value={current.vehicleValue!} amount={current.amount!} currency={currency} />
                  {result.openingFee + result.installmentFee > 0 && <p className="mt-2 text-sm text-body">La cuota ya incluye los gastos.</p>}
                  {result.status === "evaluacion" && (
                    <p className="mt-4 rounded-control bg-warn-soft px-4 py-3 text-sm text-warn">
                      Supera el {percent(settings.autoLtv)} del valor del auto. Lo tiene que evaluar un asesor.
                    </p>
                  )}
                </>
              ) : result.status === "excede" ? (
                <p className="rounded-control bg-bad-soft px-4 py-3 text-bad">Para este auto financiamos hasta {money(result.maxAmount, currency)}.</p>
              ) : (
                <p className="text-body">Completá el valor del auto y el monto a financiar para ver el anticipo y la cuota.</p>
              )}
            </div>
            <Button type="submit" size="lg" className="mt-5 w-full">Revisar y enviar</Button>
            {attempted && pending > 0 && (
              <p role="alert" className="mt-3 text-[15px] text-bad">{pending === 1 ? "Falta corregir 1 dato." : `Faltan corregir ${pending} datos.`}</p>
            )}
          </Card>
        </div>
      </form>
      {reviewing && (
        <Dialog wide title="¿Está todo bien?" onClose={() => setReviewing(false)}>
          <DialogForm submit="Enviar solicitud" onClose={() => setReviewing(false)} onSubmit={submit}>
            {(wrongName || wrongVehicle || valueToConfirm || termNeedsApproval(term) || !vehicle.plate.trim()) && (
              <ul className="mb-6 space-y-1.5 rounded-control bg-warn-soft px-4 py-3 text-[15px] text-warn">
                {wrongName && <li>El {isValidDni(client.cuit) ? "DNI" : "CUIT"} figura a nombre de {person}, no de {client.name.trim()}.</li>}
                {wrongVehicle && <li>La patente figura como {plated.brand} {plated.model} {plated.year}.</li>}
                {valueToConfirm && <li>El valor del auto queda pendiente de confirmación.</li>}
                {termNeedsApproval(term) && <li>El plazo de {term} cuotas está sujeto a aprobación.</li>}
                {!vehicle.plate.trim() && <li>No cargaste la patente. Dejala vacía solo si es un 0 km.</li>}
              </ul>
            )}
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {[
                ["Auto", `${vehicle.brand.trim()} ${vehicle.model.trim()} ${vehicle.year}`],
                ["Patente", vehicle.plate.trim() ? showPlate(normalizePlate(vehicle.plate)) : "Sin patente"],
                ["Valor del auto", money(draft.vehicleValue ?? 0, currency)],
                ["Pone Plata en Mano", money(draft.amount ?? 0, currency)],
                ["Anticipo del cliente", money(result.downPayment, currency)],
                ["Cuotas", `${term} de ${exactMoney(result.installment, currency)}`],
                ["Cliente", client.name.trim()],
                [isValidDni(client.cuit) ? "DNI" : "CUIT o CUIL", showCuit(storedIdentity(client.cuit))],
                ["Email", client.email.trim()],
                ["Celular", client.phone.trim()],
                ["Profesión", client.profession.trim() || "Sin cargar"],
                ["Tipo de cliente", CLIENT_TYPES[draft.clientType]],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-body">{label}</dt>
                  <dd className="tnum mt-0.5 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </DialogForm>
        </Dialog>
      )}
    </>
  );
}
