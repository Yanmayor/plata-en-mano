import type { Currency } from "@/lib/domain/types";
import { ltvOf } from "@/lib/domain/credit";
import { cx, money, percent } from "@/lib/format";

/** De dónde sale cada parte del valor del auto. */
export function FundingSplit({
  value,
  amount,
  currency,
  payer = "Anticipo del cliente",
  dark,
  large,
}: {
  value: number;
  amount: number;
  currency: Currency;
  payer?: string;
  dark?: boolean;
  /** Montos más grandes, con el porcentaje abajo. */
  large?: boolean;
}) {
  const share = Math.min(ltvOf(amount, value), 100);
  const muted = dark ? "text-white/70" : "text-body";
  return (
    <div>
      <div className="flex h-7 gap-0.5" aria-hidden>
        <div className={cx("rounded transition-[width] duration-500", dark ? "bg-white" : "bg-ink")} style={{ width: `${100 - share}%` }} />
        <div className="rounded bg-brand transition-[width] duration-500" style={{ width: `${share}%` }} />
      </div>
      <dl className="mt-3.5 flex items-end justify-between gap-6">
        {[
          { label: payer, amount: Math.max(value - amount, 0), share: 100 - share, dot: dark ? "bg-white" : "bg-ink" },
          { label: "Pone Plata en Mano", amount, share, dot: "bg-brand" },
        ].map((part) => (
          <div key={part.label}>
            <dt className={cx("flex items-baseline gap-2 text-sm", muted)}>
              <span className={cx("size-2.5 shrink-0 rounded-[3px]", part.dot)} aria-hidden />
              {part.label}
            </dt>
            <dd className={cx("mt-1 font-medium", large ? "tnum text-2xl tracking-tight" : "text-lg sm:text-xl")}>
              {money(part.amount, currency)} <span className={cx("text-sm font-normal whitespace-nowrap", large && "block tracking-normal", muted)}>{percent(part.share)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Porcentaje financiado contra los dos topes del negocio. */
export function LtvMeter({ ltv, autoLtv, maxLtv }: { ltv: number; autoLtv: number; maxLtv: number }) {
  const over = ltv > autoLtv;
  return (
    <div role="img" aria-label={`Financia el ${percent(ltv)} del auto. Tope automático ${percent(autoLtv)}, tope máximo ${percent(maxLtv)}.`}>
      <div className="relative h-2 rounded-full bg-field">
        <div
          className={cx("h-full rounded-full transition-[width] duration-300", over ? "bg-warn-mark" : "bg-brand")}
          style={{ width: `${Math.min(ltv, 100)}%` }}
        />
        {[autoLtv, maxLtv].map((mark, i) => (
          <span key={i} className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded bg-ink" style={{ left: `${mark}%` }} />
        ))}
      </div>
      <div className="relative mt-2 h-5 text-[13px] text-body">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${autoLtv}%` }}>
          {percent(autoLtv)}
        </span>
        {maxLtv - autoLtv > 8 && (
          <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${Math.min(maxLtv, 95)}%` }}>
            {percent(maxLtv)}
          </span>
        )}
      </div>
    </div>
  );
}
