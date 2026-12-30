"use client";

import { useEffect, useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Badge, Card, Facts } from "@/components/ui/display";
import { Chips, Field, MoneyInput } from "@/components/ui/form";
import { ltvOf, paymentOf, quote, repriced, tableFor } from "@/lib/domain/credit";
import type { BureauReport } from "@/lib/domain/types";
import { valueFlagOf } from "@/lib/domain/value-check";
import { cuit, identityKind, cx, dateTime, money, percent, ratePercent, SYMBOL } from "@/lib/format";
import type { OperationView } from "@/lib/selectors";
import { LtvMeter } from "./funding";

const SITUATIONS = ["Sin deudas informadas", "Normal", "Riesgo bajo", "Riesgo medio", "Riesgo alto", "Irrecuperable"];
const toneOf = (s: number) => (s <= 1 ? "ok" : s === 2 ? "warn" : "bad");

export function BureauCard({ op }: { op: OperationView }) {
  const { me, api, run } = usePlatform();
  const [report, setReport] = useState<BureauReport | null>(null);
  const checked = op.bureauCheckedAt !== null;
  const document = op.client.cuit ?? "";

  useEffect(() => {
    if (!checked) return;
    let alive = true;
    api.getBureauReport(me.id, op.id).then((r) => alive && setReport(r)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [api, checked, me.id, op.id]);

  return (
    <Card title="Situación en el BCRA" action={<Badge tone="idle">Datos simulados</Badge>}>
      {!checked ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-body">{identityKind(document)} {cuit(document)}. Todavía no se consultó.</p>
          {op.advisorId === me.id && (
            <Button variant="outline" onClick={() => run(() => api.checkBureau(me.id, op.id))}>Consultar por CUIT</Button>
          )}
        </div>
      ) : (
        report && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Badge tone={toneOf(report.worstSituation)}>
                {report.worstSituation > 0 && `Situación ${report.worstSituation}: `}
                {SITUATIONS[report.worstSituation]}
              </Badge>
              <p className="text-sm text-body">{identityKind(document)} {cuit(document)} · consultado {dateTime(op.bureauCheckedAt!)}</p>
            </div>
            {report.debts.length > 0 && (
              <table className="w-full text-left text-[15px]">
                <thead className="border-b border-line text-sm text-body">
                  <tr className="[&>th]:pb-2.5 [&>th]:font-medium">
                    <th scope="col">Entidad</th>
                    <th scope="col">Situación</th>
                    <th scope="col" className="hidden sm:table-cell">Atraso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {report.debts.map((debt) => (
                    <tr key={debt.entity} className="[&>td]:py-3">
                      <td>{debt.entity}</td>
                      <td>{debt.situation}, {SITUATIONS[debt.situation].toLowerCase()}</td>
                      <td className="hidden sm:table-cell">{debt.daysLate ? `${debt.daysLate} días` : "Al día"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div>
              <h3 className="mb-2.5 text-sm text-body">Peor situación de los últimos 12 meses</h3>
              <ol className="grid grid-cols-12 gap-1">
                {report.history.map((s, i) => (
                  <li key={i} className={cx("rounded-md py-1.5 text-center text-[13px] font-medium", s === 0 ? "bg-field text-body" : { ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad" }[toneOf(s)])}>
                    <span className="sr-only">Mes {i + 1}: </span>
                    {s || "–"}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )
      )}
    </Card>
  );
}

/** Interno: qué valor puso la concesionaria contra el de referencia, y la decisión. */
export function ValueCard({ op }: { op: OperationView }) {
  const { data, me, api, run } = usePlatform();
  const flag = valueFlagOf(data.events, op.id);
  if (!flag) return null;
  const { reference } = flag;
  // Mientras está pendiente vale lo cargado ahora; después, lo que se había propuesto.
  const proposed = op.valuePending ? op.vehicleValue : flag.proposed;
  const difference = proposed - reference;
  const sign = difference > 0 ? "+" : "-";
  const cash = (value: number) => money(value, op.currency);
  const canDecide = op.valuePending && (op.advisorId === me.id || (me.role === "admin" && !op.taker));
  const decide = (choice: "propuesto" | "referencia") => run(() => api.confirmValue(me.id, op.id, choice), "Valor del auto confirmado.");
  return (
    <Card title="Valor a controlar" action={<Badge tone={op.valuePending ? "warn" : "ok"}>{op.valuePending ? "A confirmar" : `Quedó en ${cash(op.vehicleValue)}`}</Badge>}>
      <Facts
        items={[
          ["Referencia", cash(reference)],
          ["Puso la concesionaria", cash(proposed)],
          ["Diferencia", <span key="d" className={difference > 0 ? "text-bad" : undefined}>{sign}{cash(Math.abs(difference))} ({sign}{percent((Math.abs(difference) / reference) * 100)})</span>],
          ["Se financia con la referencia", percent(ltvOf(op.amount, reference))],
          ["Se financia con lo que puso", percent(ltvOf(op.amount, proposed))],
          ["Comparación con el mercado", <span key="m" className="font-normal text-body">Todavía sin datos</span>],
        ]}
      />
      {canDecide && (
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => decide("referencia")}>Usar {cash(reference)}</Button>
          <Button variant="outline" onClick={() => decide("propuesto")}>Aceptar {cash(proposed)}</Button>
        </div>
      )}
      <p className="mt-5 text-sm text-body">
        Esto lo ve solo Plata en Mano. {op.valuePending && "La concesionaria ve que está pendiente de confirmación."}
        {op.valuePending && !canDecide && " Lo decide quien tiene tomada la operación."}
      </p>
    </Card>
  );
}

/** Ajuste del monto y el plazo durante la revisión, hasta el tope máximo. */
export function AdjustCard({ op }: { op: OperationView }) {
  const { data, me, api, run } = usePlatform();
  const { settings } = data;
  const [amount, setAmount] = useState<number | null>(op.amount);
  const [term, setTerm] = useState(op.term);
  const result = quote({ ...op, amount, term }, settings);
  const charges = repriced(op, amount ?? 0, term, tableFor(data.dealerRates, op));
  const installment = paymentOf(amount ?? 0, charges, term);
  const editable = op.status === "en_revision" && op.advisorId === me.id;
  const step = op.currency === "ARS" ? 50_000 : 100;
  const changed = amount !== op.amount || term !== op.term;
  const terms = [...new Set([...settings.terms, op.term])].sort((a, b) => a - b);

  return (
    <Card title="Monto a financiar">
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-[1fr_auto]">
        <div>
          <p className="text-4xl font-medium tracking-[-0.04em]">{percent(result.ltv)}</p>
          <p className="mb-5 text-body">del valor del auto, {money(op.vehicleValue, op.currency)}</p>
          <LtvMeter ltv={result.ltv} autoLtv={settings.autoLtv} maxLtv={settings.maxLtv} />
        </div>
        <div className="sm:text-right">
          <p className="text-sm text-body">Cuota con este monto</p>
          <p className="mt-1 text-2xl font-medium tracking-tight">{money(installment, op.currency)}</p>
          {charges.monthlyRate !== op.monthlyRate && (
            <p className="mt-2 text-sm text-warn">La tasa pasa de {ratePercent(op.monthlyRate)} a {ratePercent(charges.monthlyRate)} mensual</p>
          )}
          {op.requestedAmount !== op.amount && <p className="mt-2 text-sm text-body">El cliente pidió {money(op.requestedAmount, op.currency)}</p>}
        </div>
      </div>
      {editable && (
        <div className="mt-6 space-y-6 border-t border-line pt-6">
          <Field label="Préstamo"><MoneyInput prefix={SYMBOL[op.currency]} value={amount} onValue={setAmount} /></Field>
          <input
            type="range"
            aria-label="Ajustar el préstamo"
            aria-valuetext={money(amount ?? 0, op.currency)}
            className="range"
            min={step}
            max={Math.max(result.maxAmount, step)}
            step={step}
            value={Math.min(amount ?? 0, result.maxAmount)}
            onChange={(e) => setAmount(Number(e.target.value))}
            style={{ "--fill": `${Math.min(((amount ?? 0) / result.maxAmount) * 100, 100)}%` } as React.CSSProperties}
          />
          <Chips<number> label="Plazo" size="sm" value={term} onValue={setTerm} options={terms.map((t) => ({ value: t, label: t === 1 ? "1 mes" : `${t} meses` }))} />
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!changed || result.status === "incompleta" || result.status === "excede"} onClick={() => run(() => api.adjustTerms(me.id, op.id, { amount: amount ?? 0, term }), "Monto y plazo actualizados.")}>
              Guardar ajuste
            </Button>
            {changed && <Button variant="ghost" onClick={() => { setAmount(op.amount); setTerm(op.term); }}>Descartar</Button>}
            {result.status === "excede" && <p className="text-sm text-bad">El máximo es {money(result.maxAmount, op.currency)}.</p>}
          </div>
        </div>
      )}
    </Card>
  );
}
