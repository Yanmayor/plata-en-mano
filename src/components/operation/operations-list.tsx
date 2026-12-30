"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Empty, StatusBadge } from "@/components/ui/display";
import { Chips } from "@/components/ui/form";
import { isCancelled } from "@/lib/domain/dealer-request";
import { isOpen } from "@/lib/domain/pipeline";
import { money, plate, shortDate } from "@/lib/format";
import { matches, vehicleName, type OperationView } from "@/lib/selectors";

type Filter = "curso" | "liberadas" | "rechazadas" | "canceladas" | "valor" | "todas";
const FILTERS: { value: Filter; label: string; test(op: OperationView): boolean }[] = [
  { value: "curso", label: "En curso", test: (op) => isOpen(op.status) },
  { value: "valor", label: "Valor a confirmar", test: (op) => op.valuePending },
  { value: "liberadas", label: "Liberadas", test: (op) => op.status === "liberada" },
  { value: "rechazadas", label: "Rechazadas", test: (op) => op.status === "rechazada" && !isCancelled(op) },
  { value: "canceladas", label: "Canceladas", test: isCancelled },
  { value: "todas", label: "Todas", test: () => true },
];

export function OperationsList({ operations }: { operations: OperationView[] }) {
  const { me } = usePlatform();
  const [filter, setFilter] = useState<Filter>("curso");
  const [query, setQuery] = useState("");
  const rows = operations.filter((op) => FILTERS.find((f) => f.value === filter)!.test(op) && matches(op, query));
  const showDealer = me.role !== "concesionaria";
  const showAdvisor = me.role !== "asesor";

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Chips<Filter>
          label="Filtrar por estado"
          hideLabel
          size="sm"
          value={filter}
          onValue={setFilter}
          options={FILTERS.filter((f) => !["canceladas", "valor"].includes(f.value) || filter === f.value || operations.some(f.test)).map((f) => ({ value: f.value, label: `${f.label} ${operations.filter(f.test).length}` }))}
        />
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Buscar operaciones</span>
          <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-body" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cliente, auto, patente o código"
            className="h-11 w-full rounded-full border border-line bg-white pr-4 pl-10 text-sm placeholder:text-body/80 focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
          />
        </label>
      </div>

      {rows.length === 0 ? (
        <Empty title="No hay operaciones para mostrar">
          {query ? "Ninguna coincide con la búsqueda. Probá con otro dato o cambiá el filtro." : "Cuando haya operaciones en este estado, van a aparecer acá."}
        </Empty>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-card border border-line bg-white shadow-card md:block">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-line text-sm text-body">
                <tr className="[&>th]:px-5 [&>th]:py-3.5 [&>th]:font-medium">
                  <th scope="col">Auto</th>
                  <th scope="col">Cliente</th>
                  {showDealer && <th scope="col" className="hidden lg:table-cell">Concesionaria</th>}
                  {showAdvisor && <th scope="col" className="hidden lg:table-cell">Asesor</th>}
                  <th scope="col" className="text-right">Préstamo</th>
                  <th scope="col">Estado</th>
                  <th scope="col" className="text-right">Ingresó</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((op) => (
                  <tr key={op.id} className="relative transition-colors hover:bg-page [&>td]:px-5 [&>td]:py-4">
                    <td>
                      <Link href={`/operaciones/${op.id}`} className="font-medium after:absolute after:inset-0">
                        {vehicleName(op)}
                      </Link>
                      <span className="block text-sm text-body">
                        {op.code} · {plate(op.vehicle.plate)}
                      </span>
                    </td>
                    <td>{op.client.name}</td>
                    {showDealer && <td className="hidden lg:table-cell">{op.dealer?.name ?? <span className="text-body">Particular</span>}</td>}
                    {showAdvisor && <td className="hidden lg:table-cell">{op.advisor?.name ?? <span className="text-body">Sin asignar</span>}</td>}
                    <td className="tnum text-right whitespace-nowrap">{money(op.amount, op.currency)}</td>
                    <td><StatusBadge op={op} dealer={!showDealer} />{op.valuePending && <span className="mt-1.5 block text-[13px] text-warn">{showDealer ? "Valor a confirmar" : "Valor pendiente de confirmación"}</span>}</td>
                    <td className="text-right whitespace-nowrap text-body">{shortDate(op.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden">
            {rows.map((op) => (
              <li key={op.id} className="relative rounded-card border border-line bg-white p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/operaciones/${op.id}`} className="font-medium after:absolute after:inset-0">
                    {vehicleName(op)}
                  </Link>
                  <span className="tnum font-medium whitespace-nowrap">{money(op.amount, op.currency)}</span>
                </div>
                <p className="mt-0.5 mb-3 text-sm text-body">{op.client.name} · {op.code}</p>
                <StatusBadge op={op} dealer={!showDealer} />{op.valuePending && <span className="mt-1.5 block text-[13px] text-warn">{showDealer ? "Valor a confirmar" : "Valor pendiente de confirmación"}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
