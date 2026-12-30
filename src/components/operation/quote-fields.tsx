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

/** El valor del auto. `locked`: en gris, porque ya lo completó la patente. `note` va debajo. */
export function VehicleValueField({ label, value, onValue, error, locked = false, note }: { label?: string; value: QuoteDraft; onValue(value: QuoteDraft): void; error?: string; locked?: boolean; note?: ReactNode }) {
  return (
    <>
      <Field label={label ?? (value.type === "compra" ? "Valor del vehículo a comprar" : "Valor de tu vehículo (garantía)")} error={error}>
        <MoneyInput
          name="vehicleValue"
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

/** Los campos del cotizador de la web: moneda, monto, valor, plazo y tipo de cliente. */
export function QuoteFields({ value, onValue, errors = {}, valueElsewhere = false, companies = true }: { value: QuoteDraft; /** La pantalla ya muestra el valor del auto en otro bloque. */ valueElsewhere?: boolean; /** Ofrecer "Empresa" como tipo de cliente. */ companies?: boolean; onValue(value: QuoteDraft): void; errors?: { amount?: string; vehicleValue?: string; term?: string } }) {
  const { settings } = usePlatform().data;
  const set = (patch: Partial<QuoteDraft>) => onValue({ ...value, ...patch });
  const buying = value.type === "compra";
  const limits = quote(value, settings);
  const limit = limits.autoAmount > 0 && (
    <p className="mt-2.5 text-sm text-body">
      Podés pedir hasta{" "}
      <button type="button" className="font-medium text-brand hover:underline" onClick={() => set({ amount: limits.autoAmount })}>
        {money(limits.autoAmount, value.currency)}
      </button>
      {limits.maxAmount > limits.autoAmount && <>, o hasta {money(limits.maxAmount, value.currency)} si lo evalúa un asesor</>}.
    </p>
  );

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
      <div>
        <Field label={buying ? "¿Cuánto querés financiar?" : "¿Cuánto necesitás?"} error={errors.amount}>
          <MoneyInput name="amount" aria-invalid={!!errors.amount} prefix={SYMBOL[value.currency]} placeholder={EXAMPLES[value.currency][0]} value={value.amount} onValue={(amount) => set({ amount })} />
        </Field>
        {valueElsewhere && limit}
      </div>
      {!valueElsewhere && (
        <div>
          <VehicleValueField value={value} onValue={onValue} error={errors.vehicleValue} />
          {limit}
        </div>
      )}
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
        options={(Object.keys(CLIENT_TYPES) as ClientType[]).filter((t) => companies || t !== "empresa").map((t) => ({ value: t, label: CLIENT_TYPES[t] }))}
        onValue={(clientType) => set({ clientType })}
      />
    </div>
  );
}
