"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { isCancelled } from "@/lib/domain/dealer-request";
import { usePlatform } from "@/components/platform-provider";
import { ButtonLink } from "@/components/ui/button";
import { Empty, PageHeader, StatusBadge } from "@/components/ui/display";
import { loanPosition } from "@/lib/domain/credit";
import { STATUS } from "@/lib/domain/pipeline";
import { money, shortDate } from "@/lib/format";
import { operationsFor, vehicleName } from "@/lib/selectors";

export function ClientOperationsScreen() {
  const { data, me } = usePlatform();
  const operations = operationsFor(data, me);
  return (
    <>
      <PageHeader title="Mis solicitudes" action={operations.length > 0 && <ButtonLink href="/cliente">Cotizar otro crédito</ButtonLink>}>
        El estado de cada crédito que pediste.
      </PageHeader>
      {operations.length === 0 ? (
        <Empty title="Todavía no pediste ningún crédito" action={<ButtonLink href="/cliente">Cotizá tu crédito</ButtonLink>}>
          Cotizá en 30 segundos y seguí tu solicitud desde acá.
        </Empty>
      ) : (
        <ul className="space-y-4">
          {operations.map((op) => {
            const position = loanPosition(op, data.now);
            return (
              <li key={op.id} className="group relative grid gap-4 rounded-card border border-line bg-white p-5 shadow-card transition-colors hover:border-ink/25 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-10 sm:p-7">
                <div>
                  <StatusBadge op={op} />
                  <h2 className="mt-3 text-xl tracking-tight">
                    <Link href={`/operaciones/${op.id}`} className="after:absolute after:inset-0 after:rounded-card">
                      {vehicleName(op)} {op.vehicle.year}
                    </Link>
                  </h2>
                  <p className="mt-1 max-w-[56ch] text-[15px] text-body">{isCancelled(op) ? op.rejectionReason : STATUS[op.status].client}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-2xl font-medium tracking-tight">{money(op.amount, op.currency)}</p>
                  <p className="text-sm text-body">
                    {op.status === "liberada" && position.next
                      ? `Próxima cuota: ${shortDate(position.next.dueDate)}`
                      : `${op.term} cuotas de ${money(position.schedule[0].payment, op.currency)}`}
                  </p>
                </div>
                <ChevronRight className="hidden size-5 text-body transition-transform group-hover:translate-x-1 sm:block" aria-hidden />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
