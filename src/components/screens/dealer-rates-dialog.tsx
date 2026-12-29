"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Chips, Field, Input, MoneyInput, Select } from "@/components/ui/form";
import { chargesOf, paymentOf } from "@/lib/domain/credit";
import type { Currency, Dealer, RateTable } from "@/lib/domain/types";
import { exactMoney, money, ratePercent, SYMBOL } from "@/lib/format";

interface Row {
  key: number;
  upTo: number | null;
  rate: string;
}
interface Draft {
  rows: Row[];
  openingFee: number | null;
  installmentFee: number | null;
  rounding: number;
}

const NAMES: Record<Currency, string> = { ARS: "Pesos", USD: "Dólares" };
const SAMPLE: Record<Currency, number> = { ARS: 10_000_000, USD: 10_000 };
const ROUNDING: Record<Currency, number[]> = { ARS: [0, 100, 1_000], USD: [0, 1, 5, 10] };

const parse = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : NaN);
const show = (value: number) => String(value).replace(".", ",");
let nextKey = 0;

const toDraft = (table: RateTable): Draft => ({
  ...table,
  rows: table.ranges.map((r) => ({ key: nextKey++, upTo: r.upTo, rate: show(r.rate) })),
});
const toTable = ({ rows, ...draft }: Draft): RateTable => ({
  // Un rango intermedio sin completar va en 0 para que la regla lo rechace.
  ranges: rows.map((r, i) => ({ upTo: i === rows.length - 1 ? null : (r.upTo ?? 0), rate: parse(r.rate) })),
  openingFee: draft.openingFee ?? 0,
  installmentFee: draft.installmentFee ?? 0,
  rounding: draft.rounding,
});

/** Qué tasa paga cada monto en una concesionaria, y los cargos que suma a la cuota. */
export function DealerRatesDialog({ dealer, onClose }: { dealer: Dealer; onClose(): void }) {
  const { data, me, api, run } = usePlatform();
  const { settings } = data;
  const saved = data.dealerRates.find((r) => r.dealerId === dealer.id)?.pricing;
  const [currency, setCurrency] = useState<Currency>(settings.currencies.includes("USD") ? "USD" : settings.currencies[0]);
  const [drafts, setDrafts] = useState<Partial<Record<Currency, Draft>>>(() => ({
    ...(saved?.ARS && { ARS: toDraft(saved.ARS) }),
    ...(saved?.USD && { USD: toDraft(saved.USD) }),
  }));
  const draft = drafts[currency];
  const set = (value: Draft | undefined) => setDrafts({ ...drafts, [currency]: value });

  async function save() {
    const pricing = { ARS: drafts.ARS && toTable(drafts.ARS), USD: drafts.USD && toTable(drafts.USD) };
    if ((await run(() => api.updateDealerRates(me.id, dealer.id, pricing), "Tasas guardadas.")).ok) onClose();
  }

  return (
    <Dialog wide title={`Tasas de ${dealer.name}`} onClose={onClose}>
      <DialogForm submit="Guardar tasas" onClose={onClose} onSubmit={save}>
        <div className="space-y-7">
          {settings.currencies.length > 1 && (
            <Chips<Currency> label="Moneda" hideLabel size="sm" value={currency} onValue={setCurrency} options={settings.currencies.map((c) => ({ value: c, label: NAMES[c] }))} />
          )}
          {draft ? (
            <RateEditor key={currency} currency={currency} draft={draft} onDraft={set} />
          ) : (
            <div className="rounded-control bg-page p-5">
              <p className="mb-4 text-body">
                En {NAMES[currency].toLowerCase()} usa la tasa general: {ratePercent(settings.rates[currency])} mensual, sin gastos.
              </p>
              <Button variant="outline" onClick={() => set(toDraft({ ranges: [{ upTo: null, rate: settings.rates[currency] }], openingFee: 0, installmentFee: 0, rounding: 0 }))}>
                Cargar tasas propias
              </Button>
            </div>
          )}
        </div>
      </DialogForm>
    </Dialog>
  );
}

function RateEditor({ currency, draft, onDraft }: { currency: Currency; draft: Draft; onDraft(draft: Draft | undefined): void }) {
  const { rows } = draft;
  const last = rows.length - 1;
  const set = (patch: Partial<Draft>) => onDraft({ ...draft, ...patch });
  const setRow = (key: number, patch: Partial<Row>) => set({ rows: rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) });
  const from = (i: number) => (i === 0 ? 0 : rows[i - 1].upTo === null ? null : rows[i - 1].upTo! + 1);
  const options = [...new Set([...ROUNDING[currency], draft.rounding])].sort((a, b) => a - b);

  return (
    <>
      <div>
        <table className="w-full text-left max-sm:block">
          <thead className="text-sm text-body max-sm:sr-only">
            <tr className="[&>th]:pb-2 [&>th]:font-medium">
              <th scope="col">Desde</th>
              <th scope="col">Hasta</th>
              <th scope="col">Tasa mensual</th>
              <th scope="col"><span className="sr-only">Quitar</span></th>
            </tr>
          </thead>
          <tbody className="max-sm:block max-sm:divide-y max-sm:divide-line">
            {rows.map((row, i) => {
              const start = from(i);
              return (
                <tr key={row.key} className="max-sm:grid max-sm:grid-cols-[1fr_7rem_2.25rem] max-sm:items-center max-sm:gap-x-2 max-sm:py-3 sm:[&>td]:py-1.5 sm:[&>td]:pr-3">
                  <td className="tnum whitespace-nowrap max-sm:col-span-3 max-sm:pb-2"><span className="text-body sm:hidden">Desde </span>{start === null ? "—" : money(start, currency)}</td>
                  <td>
                    {i === last ? (
                      <span className="text-body"><span className="sm:hidden">Hasta: </span><span className="max-sm:lowercase">Sin límite</span></span>
                    ) : (
                      <MoneyInput aria-label={`Hasta, rango ${i + 1}`} prefix={SYMBOL[currency]} value={row.upTo} onValue={(upTo) => setRow(row.key, { upTo })} />
                    )}
                  </td>
                  <td className="sm:w-32">
                    <span className="relative block">
                      <Input inputMode="decimal" aria-label={`Tasa mensual, rango ${i + 1}`} className="tnum h-14 pr-9 text-lg" value={row.rate} onChange={(e) => setRow(row.key, { rate: e.target.value })} />
                      <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-body">%</span>
                    </span>
                  </td>
                  <td className="w-9 pr-0!">
                    {i !== last && (
                      <button type="button" aria-label={`Quitar el rango ${i + 1}`} onClick={() => set({ rows: rows.filter((r) => r.key !== row.key) })} className="rounded-full p-2 text-body hover:bg-field hover:text-ink">
                        <X className="size-5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => set({ rows: [...rows.slice(0, last), { key: nextKey++, upTo: null, rate: rows[last].rate }, rows[last]] })}>
          <Plus aria-hidden />Agregar rango
        </Button>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Gasto total" hint="Se reparte entre las cuotas.">
          <MoneyInput prefix={SYMBOL[currency]} value={draft.openingFee} onValue={(openingFee) => set({ openingFee })} />
        </Field>
        <Field label="Cargo por cuota" hint="Se suma a cada una.">
          <MoneyInput prefix={SYMBOL[currency]} value={draft.installmentFee} onValue={(installmentFee) => set({ installmentFee })} />
        </Field>
        <Field label="Redondeo" hint="Siempre para arriba.">
          <Select className="h-14" value={draft.rounding} onChange={(e) => set({ rounding: Number(e.target.value) })}>
            {options.map((n) => <option key={n} value={n}>{n === 0 ? "Sin redondeo" : `De a ${money(n, currency)}`}</option>)}
          </Select>
        </Field>
      </div>

      <Preview currency={currency} table={toTable(draft)} />
      <Button size="sm" variant="ghost" className="-ml-4" onClick={() => onDraft(undefined)}>Volver a la tasa general</Button>
    </>
  );
}

function Preview({ currency, table }: { currency: Currency; table: RateTable }) {
  const { settings } = usePlatform().data;
  const [amount, setAmount] = useState<number | null>(SAMPLE[currency]);
  const rate = chargesOf(table, amount ?? 0, settings.terms[0]).monthlyRate;
  const ready = !!amount && Number.isFinite(rate);
  return (
    <section aria-label="Prueba de cuotas" className="rounded-control bg-page p-5">
      <Field label="Probá con un monto"><MoneyInput prefix={SYMBOL[currency]} value={amount} onValue={setAmount} /></Field>
      {ready && (
        <div aria-live="polite">
          <p className="mt-4 text-[15px]">Le toca una tasa del <strong className="font-medium">{ratePercent(rate)}</strong> mensual.</p>
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {settings.terms.map((term) => (
              <div key={term} className="rounded-control border border-line bg-white px-3.5 py-2.5">
                <dt className="text-[13px] text-body">{term === 1 ? "1 cuota" : `${term} cuotas`}</dt>
                <dd className="tnum font-medium">{exactMoney(paymentOf(amount, chargesOf(table, amount, term), term), currency)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
