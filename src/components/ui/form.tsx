"use client";

import { ChevronDown } from "lucide-react";
import { useId, useRef, type ComponentProps, type ReactNode } from "react";
import { cx, number } from "@/lib/format";

const CONTROL =
  "h-12 w-full rounded-control border border-line bg-white px-4 text-[15px] text-ink transition-colors placeholder:text-[#8b94a3] hover:border-ink/25 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15 aria-invalid:border-bad aria-readonly:bg-field aria-readonly:text-body disabled:bg-field disabled:text-body";

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-2 block text-sm font-medium text-body">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-[13px] font-medium text-bad">{error}</span> : hint && <span className="mt-1.5 block text-[13px] text-body">{hint}</span>}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(CONTROL, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cx(CONTROL, "h-auto min-h-28 py-3", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select className={cx(CONTROL, "appearance-none pr-10", className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4.5 -translate-y-1/2 text-body" aria-hidden />
    </span>
  );
}

/** Número con separador de miles y prefijo de moneda. Mantiene el cursor en su lugar al reformatear. */
export function MoneyInput({
  value,
  onValue,
  prefix,
  centered = false,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "prefix"> & {
  value: number | null;
  onValue(value: number | null): void;
  prefix: string;
  /** Moneda y número juntos, en el centro del campo. */
  centered?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <span className="relative block">
      <span className={cx("pointer-events-none absolute inset-y-0 flex items-center text-[15px] text-body", centered ? "inset-x-0 justify-center" : "left-4")} aria-hidden={centered || undefined}>
        {centered ? (
          <>
            <span className="w-11 shrink-0">{prefix}</span>
            {/* Copia invisible del número: deja la moneda pegada a él, tenga las cifras que tenga. */}
            <span className="tnum invisible text-lg">{value === null ? props.placeholder : number(value)}</span>
          </>
        ) : (
          prefix
        )}
      </span>
      <input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        className={cx(CONTROL, "tnum h-14 text-lg", centered ? "pr-0 pl-11 text-center" : prefix.length > 1 ? "pl-15" : "pl-10")}
        value={value === null ? "" : number(value)}
        onChange={(event) => {
          const input = event.target;
          const after = input.value.slice(input.selectionStart ?? 0).replace(/\D/g, "").length;
          const digits = input.value.replace(/\D/g, "").slice(0, 12);
          onValue(digits ? Number(digits) : null);
          requestAnimationFrame(() => {
            const el = ref.current;
            if (!el || document.activeElement !== el) return;
            let position = el.value.length;
            for (let left = after; left > 0 && position > 0; position--) if (/\d/.test(el.value[position - 1])) left--;
            el.setSelectionRange(position, position);
          });
        }}
        {...props}
      />
    </span>
  );
}

/** Chips segmentados: una sola opción elegida. */
export function Chips<T extends string | number>({
  label,
  options,
  value,
  onValue,
  hideLabel,
  size = "md",
  after,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onValue(value: T): void;
  hideLabel?: boolean;
  size?: "sm" | "md";
  /** Va en la misma fila, después de las opciones. */
  after?: ReactNode;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLabel ? "sr-only" : "mb-2 text-sm font-medium text-body"}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              className="peer sr-only"
              checked={option.value === value}
              onChange={() => onValue(option.value)}
            />
            <span
              className={cx(
                "flex items-center rounded-control bg-field font-medium text-body transition-colors hover:text-ink peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
                size === "sm" ? "h-9 px-3.5 text-sm" : "h-11 px-4.5 text-[15px]",
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
        {after}
      </div>
    </fieldset>
  );
}
