"use client";

import { useState, type ReactNode } from "react";
import { usePlatform, type QuoteDraft } from "@/components/platform-provider";
import { Chips, Field, MoneyInput } from "@/components/ui/form";
import { quote } from "@/lib/domain/credit";
import type { ClientType, Currency } from "@/lib/domain/types";
import { termNeedsApproval } from "@/lib/domain/dealer-request";
import { cx, money, SYMBOL } from "@/lib/format";
import { CLIENT_TYPES } from "@/lib/roles";

const EXAMPLES: Record<Currency, [string, string]> = {
  ARS: ["5.000.000", "12.000.000"],
  USD: ["4.000", "10.000"],
};
const CURRENCY_LABEL: Record<Currency, string> = { ARS: "Pesos (ARS)", USD: "Dólares (USD)" };

/** El valor del auto. `locked`: en gris, porque ya lo completó la patente. `note` va debajo. */
export function VehicleValueField({ label, value, onValue, error, locked = false, centered, note }: { label?: string; value: QuoteDraft; onValue(value: QuoteDraft): void; error?: string; locked?: boolean; centered?: boolean; note?: ReactNode }) {
  return (
    <>
      <Field label={label ?? (value.type === "compra" ? "Valor del vehículo a comprar" : "Valor de tu vehículo (garantía)")} error={error}>
        <MoneyInput
          name="vehicleValue"
          centered={centered}
          readOnly={locked}
          aria-readonly={locked}
          aria-invalid={!!error}
          prefix={SYMBOL[value.currency]}
          placeholder={EXAMPLES[value.currency][1]}
          value={value.vehicleValue}
          onValue={(vehicleValue) => onValue({ ...value, vehicleValue })}
        />
      </Field>
      {note && <div aria-live="polite" className="mt-2 text-[13px] text-body">{note}</div>}
    </>
  );
}

const COMMON_TERMS = [6, 12, 18, 24];

/** El plazo en una fila: los comunes a la vista y el resto detrás de "Más opciones". */
function TermChips({ terms, value, onValue }: { terms: number[]; value: number | null; onValue(term: number): void }) {
  const [open, setOpen] = useState(false);
  // El plazo elegido se ve siempre, aunque no sea de los comunes.
  const shown = terms.filter((t) => open || COMMON_TERMS.includes(t) || t === value);
  const more = open || shown.length < terms.length;
  return (
    <Chips
      label="Plazo en meses"
      size="sm"
      value={value}
      options={shown.map((t) => ({ value: t, label: String(t) }))}
      onValue={onValue}
      after={
        more && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="h-9 rounded-control border border-line px-2.5 text-[13px] font-medium text-body transition-colors hover:border-ink/25 hover:text-ink">
            {open ? "Menos opciones" : "Más opciones"}
          </button>
        )
      }
    />
  );
}

/** Los campos del cotizador de la web: moneda, monto, valor, plazo y tipo de cliente. */
export function QuoteFields({ value, onValue, errors = {}, compact = false, companies = true }: { value: QuoteDraft; /** Ocupa menos alto. El valor del auto lo muestra la pantalla en otro bloque. */ compact?: boolean; /** Ofrecer "Empresa" como tipo de cliente. */ companies?: boolean; onValue(value: QuoteDraft): void; errors?: { amount?: string; vehicleValue?: string; term?: string } }) {
  const { data: { settings }, me } = usePlatform();
  const set = (patch: Partial<QuoteDraft>) => onValue({ ...value, ...patch });
  const buying = value.type === "compra";
  const limits = quote(value, settings);
  const limit = limits.autoAmount > 0 && (
    <p className={cx("text-sm text-body", compact ? "mt-1.5" : "mt-2.5")}>
      Podés pedir hasta{" "}
      <button type="button" className="font-medium text-brand hover:underline" onClick={() => set({ amount: limits.autoAmount })}>
        {money(limits.autoAmount, value.currency)}
      </button>
      {limits.maxAmount > limits.autoAmount && <>, o hasta {money(limits.maxAmount, value.currency)} si lo evalúa un asesor</>}.
    </p>
  );

  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      {settings.currencies.length > 1 && (
        <Chips
          label="Moneda"
          value={value.currency}
          options={settings.currencies.map((c) => ({ value: c, label: CURRENCY_LABEL[c] }))}
          onValue={(currency) => currency !== value.currency && set({ currency, amount: null, vehicleValue: null })}
        />
      )}
      <div>
        <Field label={buying ? "¿Cuánto querés financiar?" : "¿Cuánto necesitás?"} error={errors.amount}>
          <MoneyInput name="amount" aria-invalid={!!errors.amount} prefix={SYMBOL[value.currency]} placeholder={EXAMPLES[value.currency][0]} value={value.amount} onValue={(amount) => set({ amount })} />
        </Field>
        {compact && limit}
      </div>
      {!compact && (
        <div>
          <VehicleValueField value={value} onValue={onValue} error={errors.vehicleValue} />
          {limit}
        </div>
      )}
      {compact ? (
        <TermChips terms={settings.terms} value={value.term} onValue={(term) => set({ term })} />
      ) : (
        <Chips
          label="Plazo"
          value={value.term}
          options={settings.terms.map((t) => ({ value: t, label: t === 1 ? "1 mes" : `${t} meses` }))}
          onValue={(term) => set({ term })}
        />
      )}
      <div aria-live="polite" className="empty:hidden">
        {me.role === "concesionaria" && termNeedsApproval(value.term) && (
          <p className="-mt-1 rounded-control bg-warn-soft px-4 py-2.5 text-[15px] text-warn"><strong className="font-medium">Sujeto a aprobación</strong> por el plazo de {value.term} cuotas.</p>
        )}
      </div>
      {errors.term && <p className="-mt-2 text-[13px] font-medium text-bad">{errors.term}</p>}
      <Chips<ClientType>
        label="Tipo de cliente"
        size={compact ? "sm" : "md"}
        value={value.clientType}
        options={(Object.keys(CLIENT_TYPES) as ClientType[]).filter((t) => companies || t !== "empresa").map((t) => ({ value: t, label: CLIENT_TYPES[t] }))}
        onValue={(clientType) => set({ clientType })}
      />
    </div>
  );
}
