"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LtvMeter } from "@/components/operation/funding";
import { OperationsList } from "@/components/operation/operations-list";
import { usePlatform } from "@/components/platform-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Empty, PageHeader, StatusBadge } from "@/components/ui/display";
import { ltvOf } from "@/lib/domain/credit";
import { isOpen } from "@/lib/domain/pipeline";
import { elapsed, money, percent } from "@/lib/format";
import { CLIENT_TYPES } from "@/lib/roles";
import { operationsFor, vehicleName } from "@/lib/selectors";

export function AdvisorQueueScreen() {
  const { data, me, api, run } = usePlatform();
  const router = useRouter();
  const { settings } = data;
  const queue = operationsFor(data, me)
    .filter((op) => !op.advisorId && isOpen(op.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <>
      <PageHeader title="Cola de solicitudes">
        {queue.length === 0 ? "Estás al día." : `${queue.length === 1 ? "Hay 1 solicitud" : `Hay ${queue.length} solicitudes`} sin asesor. Primero va la que más espera.`}
      </PageHeader>
      {queue.length === 0 ? (
        <Empty title="No hay solicitudes en espera" action={<ButtonLink href="/asesor/operaciones">Ver mis operaciones</ButtonLink>}>
          Cuando entre una nueva, la vas a ver acá.
        </Empty>
      ) : (
        <ol className="space-y-4">
          {queue.map((op, i) => {
            const ltv = ltvOf(op.amount, op.vehicleValue);
            return (
              <li key={op.id} className="grid gap-x-10 gap-y-6 rounded-card border border-line bg-white p-5 shadow-card sm:p-7 lg:grid-cols-[1fr_280px_auto] lg:items-center">
                <div>
                  <div className="mb-3 flex flex-wrap gap-2">
                    <Badge tone={i === 0 ? "warn" : "idle"}>{waiting(elapsed(op.createdAt, data.now))}</Badge>
                    {op.valuePending && <Badge tone="warn">Valor a confirmar</Badge>}
                    {op.status !== "en_revision" && <StatusBadge op={op} />}
                  </div>
                  <h2 className="text-xl tracking-tight">
                    <Link href={`/operaciones/${op.id}`} className="hover:text-brand">{op.client.name}</Link>
                  </h2>
                  <p className="mt-1 text-[15px] text-body">
                    {CLIENT_TYPES[op.clientType]} · {op.type === "compra" ? "Compra" : "Garantía"}: {vehicleName(op)} {op.vehicle.year}
                    {op.dealer && ` · ${op.dealer.name}`}
                  </p>
                </div>
                <div>
                  <p className="mb-3 flex items-baseline justify-between gap-4">
                    <span className="text-lg font-medium">{money(op.amount, op.currency)}</span>
                    <span className="text-sm text-body">{percent(ltv)} del auto</span>
                  </p>
                  <LtvMeter ltv={ltv} autoLtv={settings.autoLtv} maxLtv={settings.maxLtv} />
                </div>
                <Button
                  aria-label={`Tomar la operación de ${op.client.name}`}
                  onClick={async () => {
                    if ((await run(() => api.takeOperation(me.id, op.id), "La operación es tuya.")).ok) router.push(`/operaciones/${op.id}`);
                  }}
                >
                  Tomar
                </Button>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

export function AdvisorOperationsScreen() {
  const { data, me } = usePlatform();
  return (
    <>
      <PageHeader title="Mis operaciones">Todo lo que tenés asignado y en qué etapa está.</PageHeader>
      <OperationsList operations={operationsFor(data, me).filter((op) => op.advisorId === me.id)} />
    </>
  );
}

const waiting = (time: string) => (time === "recién" ? "Recién llegada" : `Espera hace ${time}`);
