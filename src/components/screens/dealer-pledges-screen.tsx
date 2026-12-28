"use client";

import { CalendarDays, Check, ChevronDown, Stamp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/form";
import { CLIENT_DEBTS, OTHER_MOVEMENTS, PLEDGES, type Pledge } from "@/lib/data/pledges-example";
import { cx, money, plate, shortDate } from "@/lib/format";

function DeliveryDate({ pledge, date, onDate }: { pledge: Pledge; date?: string; onDate(date: string | null): void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(date ?? "");
  const id = `entrega-${pledge.code}`;
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${date ? "Cambiar" : "Poner"} fecha de entrega de ${pledge.client}`}
        onClick={() => {
          setValue(date ?? "");
          setOpen(!open);
        }}
        className="-m-2 flex items-center gap-1.5 self-start rounded-control p-2 text-[15px] font-medium whitespace-nowrap text-brand hover:bg-brand-soft"
      >
        {date ? shortDate(date) : "Poner fecha"}
        <ChevronDown className={cx("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <form
          id={id}
          onSubmit={(event) => {
            event.preventDefault();
            if (value) onDate(value);
          }}
          className="col-span-2 flex flex-wrap items-end gap-3 rounded-control bg-page p-4"
        >
          <Field label="Fecha de entrega">
            <Input type="date" required value={value} onChange={(event) => setValue(event.target.value)} />
          </Field>
          <Button type="submit">Guardar</Button>
          {date && <Button variant="ghost" onClick={() => onDate(null)}>Quitar fecha</Button>}
        </form>
      )}
    </>
  );
}

function Amount({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div>
      <dt className="text-[13px] text-body">{label}</dt>
      <dd className={cx("tnum font-medium", className)}>{children}</dd>
    </div>
  );
}

function PledgeRow({ pledge, date, onDate }: { pledge: Pledge; date?: string; onDate(date: string | null): void }) {
  const settled = pledge.paid >= pledge.amount;
  return (
    <li className={cx("-mx-3 grid grid-cols-[1fr_auto] gap-x-6 gap-y-3 px-3 py-4", settled && "bg-ok-soft/60")}>
      <div className="min-w-0">
        <h3 className="font-medium"><span className="mr-2 font-normal text-body">{pledge.code}</span>{pledge.client}</h3>
        <p className="mt-0.5 text-sm text-body"><span className="mr-2 whitespace-nowrap">{plate(pledge.plate)}</span>{pledge.vehicle}</p>
        {pledge.notaryDate && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm">
            <Stamp className="size-4 shrink-0 text-body" aria-hidden />
            En la escribanía para la firma desde el {shortDate(pledge.notaryDate)}
          </p>
        )}
        {pledge.note && <p className="mt-1.5 text-sm">{pledge.note}</p>}
      </div>
      <DeliveryDate key={date ?? "sin-fecha"} pledge={pledge} date={date} onDate={onDate} />
      {settled ? (
        <p className="col-span-2 flex items-center gap-1.5 text-[15px] font-medium text-ok">
          <Check className="size-4.5" aria-hidden />
          Pagada: {money(pledge.amount, "USD")}
        </p>
      ) : (
        <dl className="col-span-2 grid max-w-md grid-cols-3 gap-4">
          <Amount label="A pagar">{money(pledge.amount, "USD")}</Amount>
          <Amount label="Pagado">{money(pledge.paid, "USD")}</Amount>
          <Amount label="Falta" className="text-ok">{money(pledge.amount - pledge.paid, "USD")}</Amount>
        </dl>
      )}
    </li>
  );
}

function Total({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-1.5">
      <dt className="text-body">{label}</dt>
      <dd className={cx("tnum text-right font-medium", className)}>{children}</dd>
    </div>
  );
}

/** Vista de prueba: las fechas quedan solo en pantalla hasta definir cómo se guardan. */
export function DealerPledgesScreen() {
  const { data, me } = usePlatform();
  const dealer = data.dealers.find((d) => d.id === me.dealerId);
  const [dates, setDates] = useState<Record<string, string | null>>({});
  const setDate = (code: string, date: string | null) => setDates((all) => ({ ...all, [code]: date }));

  const undated = PLEDGES.filter((p) => !dates[p.code]);
  const dated = PLEDGES.filter((p) => dates[p.code]).sort((a, b) => dates[a.code]!.localeCompare(dates[b.code]!));
  const amount = PLEDGES.reduce((sum, p) => sum + p.amount, 0);
  const paid = PLEDGES.reduce((sum, p) => sum + p.paid, 0);

  const list = (pledges: Pledge[]) => (
    <ul className="divide-y divide-line">
      {pledges.map((p) => <PledgeRow key={p.code} pledge={p} date={dates[p.code] ?? undefined} onDate={(date) => setDate(p.code, date)} />)}
    </ul>
  );
  const count = (n: number) => <span className="tnum text-body">{n}</span>;

  return (
    <>
      <PageHeader title="Prendas">Los autos de {dealer?.name}: cuándo se entregan y cuánto falta que te paguen.</PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card title="Sin fecha de entrega" action={count(undated.length)}>
            {undated.length ? list(undated) : <p className="text-body">Todas tienen fecha.</p>}
          </Card>
          <Card title="Con fecha de entrega" action={count(dated.length)}>
            {dated.length ? list(dated) : (
              <p className="flex items-center gap-2 text-body"><CalendarDays className="size-4.5 shrink-0" aria-hidden />Todavía ninguna tiene fecha.</p>
            )}
          </Card>
        </div>
        <aside className="order-first space-y-6 lg:sticky lg:top-24 lg:order-none">
          <Card title="Pago de las prendas">
            <dl>
              <Total label="A pagar">{money(amount, "USD")}</Total>
              <Total label="Pagado">{money(paid, "USD")}</Total>
              <Total label="Falta" className="text-ok">{money(amount - paid, "USD")}</Total>
            </dl>
            <h3 className="mt-4 border-t border-line pt-4 text-[15px]">Otros movimientos</h3>
            <dl><Total label="A favor" className="text-ok">{money(OTHER_MOVEMENTS, "USD")}</Total></dl>
          </Card>
          <Card title="Pagos de clientes">
            <dl>
              <Total label="Nos deben en dólares" className="text-bad">{money(CLIENT_DEBTS.USD, "USD")}</Total>
              <Total label="Nos deben en pesos" className="text-bad">{money(CLIENT_DEBTS.ARS, "ARS")}</Total>
            </dl>
          </Card>
        </aside>
      </div>
    </>
  );
}
