"use client";

import type { ReactNode } from "react";
import { usePlatform, type QuoteDraft } from "@/components/platform-provider";
import { Chips, Field, MoneyInput } from "@/components/ui/form";
import { quote } from "@/lib/domain/credit";
import type { ClientType, Currency } from "@/lib/domain/types";
import { money, SYMBOL } from "@/lib/format";
import { CLIENT_TYPES } from "@/lib/roles";

const EXAMPLES: Record<Currency, [string, string]> = {
  ARS: ["5.000.000", "12.000.000"],
  USD: ["4.000", "10.000"],
};
const CURRENCY_LABEL: Record<Currency, string> = { ARS: "Pesos (ARS)", USD: "Dólares (USD)" };

/** Los campos del cotizador de la web: moneda, monto, valor, plazo y tipo de cliente. */
export function QuoteFields({ value, onValue, errors = {}, valueLocked = false, valueNote }: { value: QuoteDraft; valueLocked?: boolean; /** Va debajo del valor del auto. */ valueNote?: ReactNode; onValue(value: QuoteDraft): void; errors?: { amount?: string; vehicleValue?: string; term?: string } }) {
  const { settings } = usePlatform().data;
  const set = (patch: Partial<QuoteDraft>) => onValue({ ...value, ...patch });
  const buying = value.type === "compra";
  const limits = quote(value, settings);
  const [amountExample, valueExample] = EXAMPLES[value.currency];

  return (
    <div className="space-y-6">
      {settings.currencies.length > 1 && (
        <Chips
          label="Moneda"
          value={value.currency}
          options={settings.currencies.map((c) => ({ value: c, label: CURRENCY_LABEL[c] }))}
          onValue={(currency) => currency !== value.currency && set({ currency, amount: null, vehicleValue: null })}
        />
      )}
      <Field label={buying ? "¿Cuánto querés financiar?" : "¿Cuánto necesitás?"} error={errors.amount}>
        <MoneyInput name="amount" aria-invalid={!!errors.amount} prefix={SYMBOL[value.currency]} placeholder={amountExample} value={value.amount} onValue={(amount) => set({ amount })} />
      </Field>
      <div>
        <Field label={buying ? "Valor del vehículo a comprar" : "Valor de tu vehículo (garantía)"} error={errors.vehicleValue}>
          <MoneyInput name="vehicleValue" readOnly={valueLocked} aria-readonly={valueLocked} aria-invalid={!!errors.vehicleValue} prefix={SYMBOL[value.currency]} placeholder={valueExample} value={value.vehicleValue} onValue={(vehicleValue) => set({ vehicleValue })} />
        </Field>
        {valueNote && <div aria-live="polite" className="mt-2 text-[13px] text-body">{valueNote}</div>}
        {limits.autoAmount > 0 && (
          <p className="mt-2.5 text-sm text-body">
            Podés pedir hasta{" "}
            <button type="button" className="font-medium text-brand hover:underline" onClick={() => set({ amount: limits.autoAmount })}>
              {money(limits.autoAmount, value.currency)}
            </button>
            {limits.maxAmount > limits.autoAmount && <>, o hasta {money(limits.maxAmount, value.currency)} si lo evalúa un asesor</>}.
          </p>
        )}
      </div>
      <Chips
        label="Plazo"
        value={value.term}
        options={settings.terms.map((t) => ({ value: t, label: t === 1 ? "1 mes" : `${t} meses` }))}
        onValue={(term) => set({ term })}
      />
      {errors.term && <p className="-mt-4 text-[13px] font-medium text-bad">{errors.term}</p>}
      <Chips<ClientType>
        label="Tipo de cliente"
        value={value.clientType}
        options={(Object.keys(CLIENT_TYPES) as ClientType[]).map((t) => ({ value: t, label: CLIENT_TYPES[t] }))}
        onValue={(clientType) => set({ clientType })}
      />
    </div>
  );
}
