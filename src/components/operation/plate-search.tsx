import { LoaderCircle, Search, Zap } from "lucide-react";
import { useId } from "react";
import { cx } from "@/lib/format";

/** La patente como primer dato: de ella sale todo lo demás. */
export function PlateSearch({ value, onValue, error, searching }: { value: string; onValue(plate: string): void; error?: string; searching: boolean }) {
  const id = useId();
  const Icon = searching ? LoaderCircle : Search;
  return (
    <div>
      <label htmlFor={id} className="mb-3 flex items-center gap-2 text-lg font-medium tracking-tight">
        <Zap className="size-5 shrink-0 text-brand" aria-hidden /> Empezá por acá: poné la patente
      </label>
      <span className="relative block">
        <Icon className={cx("pointer-events-none absolute top-1/2 left-5 size-6 -translate-y-1/2 text-body", searching && "animate-spin")} aria-hidden />
        <input
          id={id}
          name="plate"
          aria-invalid={!!error}
          aria-describedby={`${id}-hint`}
          autoComplete="off"
          maxLength={9}
          value={value}
          onChange={(e) => onValue(e.target.value.toUpperCase())}
          placeholder="AB123CD"
          className="h-18 w-full rounded-control border-2 border-brand/40 bg-white pr-5 pl-15 text-2xl font-medium tracking-[0.08em] text-ink transition-colors placeholder:font-normal placeholder:text-[#8b94a3] hover:border-brand/70 focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none aria-invalid:border-bad"
        />
      </span>
      <span id={`${id}-hint`} className={cx("mt-2 block text-[13px]", error ? "font-medium text-bad" : "text-body")}>
        {error ?? "Completamos el auto y su valor por vos. Dejala vacía si es un 0 km."}
      </span>
    </div>
  );
}
