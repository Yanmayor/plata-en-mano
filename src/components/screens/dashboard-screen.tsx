"use client";

import Link from "next/link";
import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Card, PageHeader } from "@/components/ui/display";
import { Chips } from "@/components/ui/form";
import { STATUS } from "@/lib/domain/pipeline";
import type { Currency } from "@/lib/domain/types";
import { compactMoney, cx, money, percent } from "@/lib/format";
import { portfolioMetrics, processMetrics } from "@/lib/metrics";
import { vehicleName } from "@/lib/selectors";

const monthName = new Intl.DateTimeFormat("es-AR", { month: "short" });
const days = (value: number | null) => (value === null ? "Sin datos" : value < 1.5 ? "1 día" : `${Math.round(value)} días`);

export function DashboardScreen() {
  const { data } = usePlatform();
  const [currency, setCurrency] = useState<Currency>("ARS");
  const portfolio = portfolioMetrics(data.operations, currency, data.now);
  const process = processMetrics(data.operations);
  const top = Math.max(...process.stages.map((s) => s.count), 1);
  const client = (id: string) => data.users.find((u) => u.id === id)?.name;

  return (
    <>
      <PageHeader
        title="Indicadores"
        action={<Chips<Currency> label="Moneda de los montos" hideLabel value={currency} onValue={setCurrency} options={[{ value: "ARS", label: "Pesos" }, { value: "USD", label: "Dólares" }]} />}
      />
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <section className="flex flex-col justify-between gap-10 rounded-[20px] bg-night p-6 text-white sm:p-9">
          <div>
            <h2 className="text-white/70">Cartera activa</h2>
            <p className="mt-2 text-5xl font-medium tracking-[-0.05em] sm:text-6xl">{compactMoney(portfolio.portfolio, currency)}</p>
            <p className="mt-3 text-white/70">
              Capital por cobrar de {portfolio.activeCount === 1 ? "1 crédito" : `${portfolio.activeCount} créditos`}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-6 border-t border-white/15 pt-6">
            <div>
              <dt className="text-sm text-white/70">Total prestado</dt>
              <dd className="mt-1 text-2xl font-medium tracking-tight">{compactMoney(portfolio.released, currency)}</dd>
            </div>
            <div>
              <dt className="text-sm text-white/70">En trámite</dt>
              <dd className="mt-1 text-2xl font-medium tracking-tight">{compactMoney(portfolio.inProgress, currency)}</dd>
            </div>
          </dl>
        </section>
        <MonthlyChart months={portfolio.months} currency={currency} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Card title="Operaciones por etapa" action={<Link href="/admin/operaciones" className="text-[15px] font-medium text-brand hover:underline">Ver operaciones</Link>}>
          <p className="mb-5 text-[15px] text-body">En pesos y en dólares. {process.open} están en curso.</p>
          <dl className="space-y-3.5">
            {process.stages.map((stage) => (
              <div key={stage.status} className="grid grid-cols-[9.5rem_1fr] items-center gap-4 text-[15px]">
                <dt className="text-body">{STATUS[stage.status].label}</dt>
                <dd className="flex items-center gap-2.5">
                  {stage.count > 0 && <span className="h-4 rounded-r bg-brand" style={{ width: `calc((100% - 2rem) * ${stage.count / top})` }} aria-hidden />}
                  <span className="tnum font-medium">{stage.count}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Card>
        <div className="space-y-6">
          <Card title="Tiempos y aprobación">
            <dl className="grid grid-cols-3 gap-4">
              {[
                ["Hasta aprobar", days(process.daysToApprove)],
                ["Hasta liberar", days(process.daysToRelease)],
                ["Se aprueba", process.approvalRate === null ? "Sin datos" : percent(process.approvalRate)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-body">{label}</dt>
                  <dd className="mt-1 text-2xl font-medium tracking-tight">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card title="Mora">
            <p className="text-2xl font-medium tracking-tight">{percent(portfolio.lateRate)}</p>
            <p className="mt-1 text-[15px] text-body">de la cartera en {currency === "ARS" ? "pesos" : "dólares"} tiene alguna cuota vencida.</p>
            {portfolio.late.length > 0 && (
              <ul className="mt-5 divide-y divide-line border-t border-line">
                {portfolio.late.map(({ op, position }) => (
                  <li key={op.id} className="flex items-baseline justify-between gap-4 pt-4 text-[15px]">
                    <span>
                      <Link href={`/operaciones/${op.id}`} className="font-medium hover:text-brand">{client(op.clientId)}</Link>
                      <span className="block text-sm text-body">{vehicleName(op)}</span>
                    </span>
                    <span className="text-right font-medium text-bad">
                      {position.overdue.length === 1 ? "1 cuota vencida" : `${position.overdue.length} cuotas vencidas`}
                      <span className="block text-sm font-normal text-body">{money(position.overdue.reduce((s, r) => s + r.payment, 0), op.currency)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function MonthlyChart({ months, currency }: { months: { start: Date; amount: number; count: number }[]; currency: Currency }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...months.map((m) => m.amount));
  const best = months.findIndex((m) => m.amount === max);
  const shown = active ?? (max > 0 ? best : null);
  return (
    <Card title="Dinero liberado por mes" className="flex flex-col">
      <div className="flex min-h-64 flex-1 items-stretch gap-2 border-b border-line">
        {months.map((month, i) => (
          <div
            key={i}
            tabIndex={0}
            role="img"
            aria-label={`${monthName.format(month.start)}: ${money(month.amount, currency)} en ${month.count} créditos`}
            className="group relative flex flex-1 flex-col items-center justify-end rounded-t-md"
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          >
            {shown === i && (
              <p className="mb-2 text-center text-sm font-medium whitespace-nowrap">
                {compactMoney(month.amount, currency)}
                <span className="block text-[13px] font-normal text-body">{month.count === 1 ? "1 crédito" : `${month.count} créditos`}</span>
              </p>
            )}
            <div
              className={cx("w-6 rounded-t transition-colors", active === i ? "bg-brand-deep" : "bg-brand")}
              style={{ height: max ? `${(month.amount / max) * 72}%` : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2 text-center text-sm text-body" aria-hidden>
        {months.map((month, i) => <span key={i} className="flex-1">{monthName.format(month.start)}</span>)}
      </div>
    </Card>
  );
}
