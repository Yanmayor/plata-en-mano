import { Search } from "lucide-react";

export function OperationSearch({ value, onValue }: { value: string; onValue(query: string): void }) {
  return (
    <label className="relative w-full sm:w-72">
      <span className="sr-only">Buscar operaciones</span>
      <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-body" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder="Cliente, auto, patente o código"
        className="h-11 w-full rounded-full border border-line bg-white pr-4 pl-10 text-sm placeholder:text-body/80 focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
      />
    </label>
  );
}
