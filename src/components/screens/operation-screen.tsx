"use client";

import { useParams } from "next/navigation";
import { Documents } from "@/components/operation/documents";
import { AdjustCard, BureauCard, ValueCard } from "@/components/operation/evaluation";
import { FundingSplit } from "@/components/operation/funding";
import { NextStep } from "@/components/operation/next-step";
import { Road } from "@/components/operation/road";
import { Schedule } from "@/components/operation/schedule";
import { Contacts, History, VehicleCard } from "@/components/operation/side";
import { usePlatform } from "@/components/platform-provider";
import { ButtonLink } from "@/components/ui/button";
import { Card, Empty } from "@/components/ui/display";
import { paymentOf } from "@/lib/domain/credit";
import { isCancelled, reviewLabel } from "@/lib/domain/dealer-request";
import { money } from "@/lib/format";
import { CLIENT_TYPES, ROLES } from "@/lib/roles";
import { operationsFor, vehicleName } from "@/lib/selectors";

export function OperationScreen() {
  const { id } = useParams<{ id: string }>();
  const { data, me } = usePlatform();
  const op = operationsFor(data, me).find((o) => o.id === id);

  if (!op) {
    return (
      <Empty title="No encontramos esta operación" action={<ButtonLink href={ROLES[me.role].home}>Volver a mi inicio</ButtonLink>}>
        Puede que se haya cancelado o que no sea tuya.
      </Empty>
    );
  }

  const staff = me.role === "asesor" || me.role === "admin";
  const buying = op.type === "compra";
  return (
    <>
      <section className="mb-6 overflow-hidden rounded-[20px] bg-night pt-7 pb-6 text-white sm:pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 px-6 sm:px-10">
          <div>
            <p className="text-white/70">{op.code} · {buying ? "Compra de auto" : "Auto como garantía"}</p>
            <h1 className="mt-1.5 text-3xl leading-tight tracking-[-0.04em] sm:text-5xl">{vehicleName(op)} {op.vehicle.year}</h1>
            <p className="mt-2 text-white/70">{op.client.name}, {CLIENT_TYPES[op.clientType].toLowerCase()}</p>
          </div>
          <div>
            <p className="text-white/70">Préstamo</p>
            <p className="text-3xl font-medium tracking-[-0.04em] sm:text-5xl">{money(op.amount, op.currency)}</p>
            <p className="mt-2 text-white/70">{op.term} cuotas de {money(paymentOf(op.amount, op, op.term), op.currency)}</p>
          </div>
        </div>
        <Road status={op.status} cancelled={isCancelled(op)} review={me.role === "concesionaria" ? reviewLabel(op)?.label : undefined} />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <NextStep key={`${me.id}-${op.status}`} op={op} />
          {buying && (
            <Card title="Cómo se paga el auto">
              <FundingSplit payer={me.role === "cliente" ? "Tu anticipo" : "Anticipo del cliente"} value={op.vehicleValue} amount={op.amount} currency={op.currency} />
            </Card>
          )}
          {staff && (
            <>
              <ValueCard op={op} />
              <BureauCard op={op} />
              <AdjustCard key={`${op.amount}-${op.term}-${op.vehicleValue}`} op={op} />
            </>
          )}
          {me.role !== "concesionaria" && op.status !== "rechazada" && <Documents op={op} />}
          {me.role !== "concesionaria" && op.approvedAt && <Schedule op={op} />}
        </div>
        <div className="space-y-6">
          <Contacts op={op} />
          <VehicleCard op={op} />
          <History op={op} />
        </div>
      </div>
    </>
  );
}
