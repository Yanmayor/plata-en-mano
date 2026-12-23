"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Card, Facts, PageHeader } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/form";
import { installmentOf } from "@/lib/domain/credit";
import type { Currency } from "@/lib/domain/types";
import { money, percent } from "@/lib/format";

const parse = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : NaN);
const show = (value: number) => String(value).replace(".", ",");
const SAMPLE: Record<Currency, number> = { ARS: 10_000_000, USD: 10_000 };
const NAMES: Record<Currency, string> = { ARS: "Pesos", USD: "Dólares" };

export function SettingsScreen() {
  const { data, me, api, run } = usePlatform();
  const { settings } = data;
  const [form, setForm] = useState({
    autoLtv: show(settings.autoLtv),
    maxLtv: show(settings.maxLtv),
    ARS: show(settings.rates.ARS),
    USD: show(settings.rates.USD),
    terms: settings.terms,
    currencies: settings.currencies,
    companyPhone: settings.companyPhone,
    companyEmail: settings.companyEmail,
  });
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  const longest = Math.max(...form.terms, 1);
  const newTerm = Number(term);
  const canAdd = Number.isInteger(newTerm) && newTerm >= 1 && newTerm <= 120 && !form.terms.includes(newTerm);
  const addTerm = () => {
    if (!canAdd) return;
    set({ terms: [...form.terms, newTerm].sort((a, b) => a - b) });
    setTerm("");
  };

  const rate = (key: "autoLtv" | "maxLtv" | Currency, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <span className="relative block">
        <Input inputMode="decimal" className="pr-10" value={form[key]} onChange={(e) => set({ [key]: e.target.value.replace(/[^\d.,]/g, "") })} />
        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-body">%</span>
      </span>
    </Field>
  );

  return (
    <>
      <PageHeader title="Parámetros">Las reglas del cotizador. Los cambios valen para las solicitudes nuevas; los créditos ya pedidos conservan su tasa.</PageHeader>
      <form
        noValidate
        className="grid items-start gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px]"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          await run(
            () =>
              api.updateSettings(me.id, {
                autoLtv: parse(form.autoLtv),
                maxLtv: parse(form.maxLtv),
                rates: { ARS: parse(form.ARS), USD: parse(form.USD) },
                terms: form.terms,
                currencies: form.currencies,
                companyPhone: form.companyPhone,
                companyEmail: form.companyEmail,
              }),
            "Parámetros guardados.",
          );
          setBusy(false);
        }}
      >
        <div className="space-y-6">
          <Card title="Cuánto se financia">
            <div className="grid gap-5 sm:grid-cols-2">
              {rate("autoLtv", "Tope automático", "Del valor del auto, sin evaluación especial.")}
              {rate("maxLtv", "Tope máximo", "Hasta donde puede llegar un asesor.")}
            </div>
          </Card>
          <Card title="Monedas y tasa mensual">
            <div className="grid gap-5 sm:grid-cols-2">
              {(["ARS", "USD"] as const).map((currency) => {
                const on = form.currencies.includes(currency);
                return (
                  <div key={currency}>
                    {rate(currency, NAMES[currency])}
                    <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-[15px]">
                      <input
                        type="checkbox"
                        className="size-4.5 accent-brand"
                        checked={on}
                        onChange={() => set({ currencies: (["ARS", "USD"] as const).filter((c) => (c === currency ? !on : form.currencies.includes(c))) })}
                      />
                      Disponible para nuevas solicitudes
                    </label>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card title="Plazos">
            <ul className="mb-5 flex flex-wrap gap-2">
              {form.terms.map((t) => (
                <li key={t} className="flex h-11 items-center gap-1 rounded-control bg-field pr-1.5 pl-4 text-[15px] font-medium">
                  {t === 1 ? "1 mes" : `${t} meses`}
                  <button type="button" aria-label={`Quitar plazo de ${t} meses`} className="rounded-full p-1.5 text-body hover:bg-white hover:text-ink" onClick={() => set({ terms: form.terms.filter((x) => x !== t) })}>
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-end gap-3">
              <Field label="Nuevo plazo, en meses" className="min-w-0 max-w-48 flex-1">
                <Input
                  inputMode="numeric"
                  value={term}
                  onChange={(e) => setTerm(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    addTerm();
                  }}
                />
              </Field>
              <Button variant="outline" className="h-12" disabled={!canAdd} onClick={addTerm}><Plus aria-hidden /> Agregar</Button>
            </div>
          </Card>
          <Card title="Contacto de la empresa">
            <p className="mb-5 text-body">Lo ven los clientes que todavía no tienen un asesor asignado.</p>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="WhatsApp"><Input type="tel" value={form.companyPhone} onChange={(e) => set({ companyPhone: e.target.value })} /></Field>
              <Field label="Email"><Input type="email" value={form.companyEmail} onChange={(e) => set({ companyEmail: e.target.value })} /></Field>
            </div>
          </Card>
        </div>
        <Card title="Así queda" className="lg:sticky lg:top-24">
          <div className="space-y-6">
            {form.currencies.map((currency) => {
              const value = SAMPLE[currency];
              const amount = (value * (parse(form.autoLtv) || 0)) / 100;
              return (
                <div key={currency}>
                  <p className="mb-3 font-medium">Auto de {money(value, currency)}</p>
                  <Facts
                    items={[
                      ["Préstamo automático", money(amount, currency)],
                      [`Cuota a ${longest} meses`, money(installmentOf(amount, parse(form[currency]) || 0, longest), currency)],
                      ["Tasa mensual", percent(parse(form[currency]) || 0)],
                    ]}
                  />
                </div>
              );
            })}
          </div>
          <Button type="submit" size="lg" className="mt-7 w-full" disabled={busy}>Guardar parámetros</Button>
        </Card>
      </form>
    </>
  );
}
