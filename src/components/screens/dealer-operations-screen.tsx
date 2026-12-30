"use client";

import Link from "next/link";
import { useState } from "react";
import { OperationSearch } from "@/components/operation/operation-search";
import { RequestDialog } from "@/components/operation/request-dialog";
import { usePlatform } from "@/components/platform-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Empty, PageHeader } from "@/components/ui/display";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Chips } from "@/components/ui/form";
import { paymentOf } from "@/lib/domain/credit";
import { CHANGE_REQUESTED, REQUEST_STATES, requestActions, requestStateOf, type RequestState } from "@/lib/domain/dealer-request";
import { STATUS } from "@/lib/domain/pipeline";
import { dateTime, exactMoney, money, plate, shortDate } from "@/lib/format";
import { matches, operationsFor, vehicleName, type OperationView } from "@/lib/selectors";

type Filter = "todos" | RequestState;

/** Todas las operaciones de la concesionaria, desde el pedido hasta que se libera el dinero. */
export function DealerOperationsScreen() {
  const { data, me } = usePlatform();
  const [filter, setFilter] = useState<Filter>("todos");
  const [query, setQuery] = useState("");
  const dealer = data.dealers.find((d) => d.id === me.dealerId);
  const requests = operationsFor(data, me);
  const count = (state: RequestState) => requests.filter((op) => requestStateOf(op) === state).length;
  const rows = requests.filter((op) => (filter === "todos" || requestStateOf(op) === filter) && matches(op, query));
  return (
    <>
      <PageHeader title="Operaciones">
        Todos los pedidos de {dealer?.name} y en qué anda cada uno.
      </PageHeader>
      {requests.length === 0 ? (
        <Empty title="Todavía no hay operaciones" action={<ButtonLink href="/concesionaria/nueva">Nuevo pedido</ButtonLink>}>
          Cuando mandes una solicitud, vas a seguir su estado desde acá.
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Chips<Filter>
              label="Filtrar por estado"
              hideLabel
              size="sm"
              value={filter}
              onValue={setFilter}
              options={[
                { value: "todos", label: `Todos ${requests.length}` },
                ...(Object.keys(REQUEST_STATES) as RequestState[]).map((state) => ({ value: state, label: `${REQUEST_STATES[state].label} ${count(state)}` })),
              ]}
            />
            <OperationSearch value={query} onValue={setQuery} />
          </div>
          {rows.length === 0 ? (
            <p className="mt-6 text-body">{query ? "Ninguna operación coincide con la búsqueda. Probá con otro dato o cambiá el filtro." : "No hay operaciones en este estado."}</p>
          ) : (
            <ul className="mt-5 space-y-4">{rows.map((op) => <RequestRow key={op.id} op={op} />)}</ul>
          )}
        </>
      )}
    </>
  );
}

function RequestRow({ op }: { op: OperationView }) {
  const { data, me, api, run } = usePlatform();
  const [modal, setModal] = useState<"editar" | "cancelar" | null>(null);
  const state = requestStateOf(op);
  // En prenda hay varios pasos: se muestra en cuál está.
  const { label, tone, text } = state === "prenda" ? { ...STATUS[op.status], text: STATUS[op.status].dealer } : REQUEST_STATES[state];
  const actions = requestActions(op, me.id);
  const close = () => setModal(null);
  const asked = data.events
    .filter((e) => e.operationId === op.id && e.message.startsWith(CHANGE_REQUESTED))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <li className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div>
          <Link href={`/operaciones/${op.id}`} className="text-lg font-medium hover:underline">{vehicleName(op)} {op.vehicle.year}</Link>
          <p className="text-sm text-body">{op.client.name} · {op.code} · {plate(op.vehicle.plate)} · {shortDate(op.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {op.valuePending && <Badge tone="warn">Valor pendiente de confirmación</Badge>}
          {op.taker && <Badge tone="idle">Tomada por {op.taker.name}</Badge>}
          <Badge tone={tone}>{label}</Badge>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="tnum text-xl font-medium tracking-tight">{money(op.amount, op.currency)}</p>
          <p className="text-sm text-body">{op.term} cuotas de {exactMoney(paymentOf(op.amount, op, op.term), op.currency)}</p>
          <p className="mt-2 text-[15px] text-body">{state === "pendiente" && !actions.edit ? "Lo mandó el cliente. Todavía no lo tomó nadie." : text}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.edit && <Button size="sm" variant="outline" onClick={() => setModal("editar")}>{actions.edit}</Button>}
          {actions.cancel && <Button size="sm" variant="ghost" onClick={() => setModal("cancelar")}>Cancelar</Button>}
        </div>
      </div>
      {asked.length > 0 && (
        <ul className="mt-5 space-y-2 border-t border-line pt-4 text-[15px]">
          {asked.map((e) => (
            <li key={e.id}>{e.message} <span className="text-sm text-body">({dateTime(e.createdAt)})</span></li>
          ))}
        </ul>
      )}
      {modal === "editar" && <RequestDialog op={op} onClose={close} />}
      {modal === "cancelar" && (
        <Dialog title="Cancelar pedido" onClose={close}>
          <DialogForm danger submit="Cancelar pedido" onClose={close} onSubmit={async () => { if ((await run(() => api.cancelOperation(me.id, op.id), "Pedido cancelado.")).ok) close(); }}>
            <p className="text-body">El pedido {op.code} del {vehicleName(op)} no sigue adelante. No se borra: queda guardado como cancelado y no se puede reabrir.</p>
          </DialogForm>
        </Dialog>
      )}
    </li>
  );
}
