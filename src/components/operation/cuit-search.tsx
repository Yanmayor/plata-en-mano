import { IdCard, LoaderCircle, Zap } from "lucide-react";
import { useId } from "react";
import { cx } from "@/lib/format";

/** El dato principal del cliente: completa el nombre. Resalta menos que la patente, que es por donde se empieza. */
export function CuitSearch({ value, onValue, error, searching }: { value: string; onValue(cuit: string): void; error?: string; searching: boolean }) {
  const id = useId();
  const Icon = searching ? LoaderCircle : IdCard;
  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-center gap-2 font-medium">
        <Zap className="size-5 shrink-0 text-brand" aria-hidden /> DNI, CUIT o CUIL
      </label>
      <span className="relative block">
        <Icon className={cx("pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-body", searching && "animate-spin")} aria-hidden />
        <input
          id={id}
          name="cuit"
          aria-invalid={!!error}
          aria-describedby={`${id}-hint`}
          autoComplete="off"
          inputMode="numeric"
          value={value}
          onChange={(e) => onValue(e.target.value)}
          placeholder="20-12345678-9"
          className="h-14 w-full rounded-control border-2 border-brand/20 bg-white pr-4 pl-12 text-lg text-ink transition-colors placeholder:text-[#8b94a3] hover:border-brand/50 focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none aria-invalid:border-bad"
        />
      </span>
      <span id={`${id}-hint`} className={cx("mt-2 block text-[13px]", error ? "font-medium text-bad" : "text-body")}>
        {error ?? "Con el CUIT completamos el nombre por vos."}
      </span>
    </div>
  );
}
