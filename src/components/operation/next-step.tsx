"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Card, Facts } from "@/components/ui/display";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { addBusinessDays, toDay } from "@/lib/domain/dates";
import { acceptsChanges, isAvailable, isCancelled, isPending, reviewLabel, sentByDealer } from "@/lib/domain/dealer-request";
import { CLIENT_DOCUMENTS, isOpen, previousStage, STATUS } from "@/lib/domain/pipeline";
import { longDate, money } from "@/lib/format";
import { ROLES } from "@/lib/roles";
import { vehicleName, type OperationView } from "@/lib/selectors";
import { RequestDialog } from "./request-dialog";

type Modal = "aprobar" | "rechazar" | "fecha" | "inscribir" | "liberar" | "volver" | "cancelar" | "cambio" | null;

/** Qué pasa ahora con la operación y qué puede hacer cada rol. */
export function NextStep({ op }: { op: OperationView }) {
  const { me, api, run } = usePlatform();
  const router = useRouter();
  const [modal, setModal] = useState<Modal>(null);
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const close = () => setModal(null);
  const open = (next: Modal) => {
    setText("");
    setDate(op.payoutDate ?? toDay(addBusinessDays(new Date(), 10)));
    setModal(next);
  };
  const finish = async (action: () => Promise<unknown>, message: string) => {
    if ((await run(action, message)).ok) close();
  };

  const mine = op.advisorId === me.id;
  const verified = op.documents.filter((d) => d.status === "verificado").length;
  // Durante la revisión solo hacen falta los documentos personales.
  const toLoad = op.documents.filter(
    (d) => (d.status === "pendiente" || d.status === "observado") && (op.status !== "en_revision" || CLIENT_DOCUMENTS.includes(d.kind)),
  ).length;
  const receiver = op.type === "garantia" ? op.client.name : (op.dealer?.name ?? "el vendedor del auto");
  const cancelled = isCancelled(op);
  const back = cancelled ? null : previousStage(op.status);
  // Lo que mandó una concesionaria se cancela y queda guardado. El resto se borra.
  const keeps = me.role !== "admin" && sentByDealer(op);
  const cancellable =
    me.role === "admin"
      ? op.status !== "liberada" && (!op.taker || mine)
      : op.status === "en_revision" && (me.role === "cliente" || (me.role === "concesionaria" && op.createdBy === me.id));

  let title = STATUS[op.status].label;
  let body: React.ReactNode = me.role === "concesionaria" ? STATUS[op.status].dealer : STATUS[op.status].client;
  let actions: React.ReactNode = null;

  const team = me.role === "asesor" || me.role === "admin";
  if (team && !mine && isAvailable(op)) {
    title = isOpen(op.status) ? "Nadie tomó esta operación" : title;
    body = isOpen(op.status)
      ? "Tomala para gestionarla. El cliente y la concesionaria van a ver tus datos de contacto."
      : "La solicitud no fue aprobada. Si cambió la situación, tomala para reabrirla.";
    actions = <Button onClick={() => run(() => api.takeOperation(me.id, op.id), "La operación es tuya.")}>Tomar operación</Button>;
  } else if (mine) {
    switch (op.status) {
      case "en_revision":
        title = "Evaluá la solicitud";
        body = op.valuePending
          ? "La concesionaria puso un valor distinto al de referencia. Confirmalo más abajo para poder aprobar."
          : op.bureauCheckedAt
          ? "Ya consultaste el BCRA. Ajustá el monto si hace falta y resolvé la solicitud."
          : "Consultá la situación del cliente en el BCRA para poder aprobar.";
        actions = (
          <>
            <Button disabled={!op.bureauCheckedAt || op.valuePending} onClick={() => open("aprobar")}>Aprobar</Button>
            <Button variant="outline" onClick={() => open("rechazar")}>Rechazar</Button>
          </>
        );
        break;
      case "aprobada":
        title = "Pedí la documentación";
        body = "El crédito está aprobado. Avisale al cliente que complete los documentos que faltan.";
        actions = <Button onClick={() => run(() => api.requestDocuments(me.id, op.id), "Pasó a documentación.")}>Pasar a documentación</Button>;
        break;
      case "documentacion":
        title = `${verified} de ${op.documents.length} documentos verificados`;
        body = op.vehicle.plate
          ? "Con todo verificado, la operación pasa al registro para inscribir la prenda."
          : "Falta cargar la patente del auto para poder inscribir la prenda.";
        actions = (
          <Button disabled={verified < op.documents.length || !op.vehicle.plate} onClick={() => run(() => api.startRegistration(me.id, op.id), "La prenda está en inscripción.")}>
            Enviar a inscripción
          </Button>
        );
        break;
      case "prenda_en_inscripcion":
        title = "Esperando al registro";
        body = "Cuando el registro inscriba la prenda, cargá el número para habilitar el pago.";
        actions = <Button onClick={() => open("inscribir")}>Confirmar inscripción</Button>;
        break;
      case "prenda_inscripta":
        title = "Autorizá el pago";
        body = `La garantía está asegurada. Podés liberar ${money(op.amount, op.currency)} para ${receiver}.`;
        actions = <Button onClick={() => open("liberar")}>Liberar dinero</Button>;
        break;
      case "liberada":
        body = `Se liberaron ${money(op.amount, op.currency)} para ${receiver}.`;
        break;
      case "rechazada":
        body = "La solicitud está cerrada. Si cambió la situación, podés reabrirla.";
        break;
    }
  } else if (team) {
    if (op.taker) title = `Tomada por ${op.taker.name}`;
    body = {
      en_revision: "Está evaluando la solicitud.",
      aprobada: "El crédito está aprobado. Falta pasar a documentación.",
      documentacion: `${verified} de ${op.documents.length} documentos verificados.`,
      prenda_en_inscripcion: "El registro automotor está inscribiendo la prenda.",
      prenda_inscripta: "La prenda está inscripta. Falta autorizar el pago.",
      liberada: `Se liberaron ${money(op.amount, op.currency)} para ${receiver}.`,
      rechazada: "La solicitud no fue aprobada.",
    }[op.status];
    if (op.taker) body = <>{body} La podés ver, pero no gestionar hasta que la suelte.</>;
    if (op.valuePending) body = <>{body} Falta confirmar el valor del auto.</>;
  } else if (me.role === "concesionaria" && sentByDealer(op) && acceptsChanges(op)) {
    const pending = isPending(op);
    title = reviewLabel(op)?.label ?? title;
    if (pending) body = "Todavía no la tomó ningún asesor. La podés editar. No entregues el auto.";
    if (op.taker) body = <>{body} Tomada por {op.taker.name}.</>;
    if (op.valuePending) body = <>{body} El valor del auto está pendiente de confirmación.</>;
    actions = <Button variant="outline" onClick={() => open("cambio")}>{pending ? "Editar" : "Pedir un cambio"}</Button>;
  } else if (me.role === "cliente" && toLoad > 0 && ["en_revision", "aprobada", "documentacion"].includes(op.status)) {
    actions = (
      <a href={`#documentos-${op.id}`} className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-[15px] font-medium text-white hover:bg-brand-deep">
        Cargar documentación
      </a>
    );
  }

  if (cancelled) {
    title = "Solicitud cancelada";
    body = `${op.rejectionReason} Queda guardada con su historial.`;
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
        <div className="max-w-[56ch] flex-1 basis-72">
          <h2 className="text-2xl tracking-tight">{title}</h2>
          <p className="mt-1.5 text-body">{body}</p>
          {op.rejectionReason && !cancelled && me.role !== "concesionaria" && <p className="mt-3 rounded-control bg-bad-soft px-4 py-3 text-[15px]">{op.rejectionReason}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
      {(op.payoutDate || (mine && (back || op.taker)) || cancellable) && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-5">
          <p className="text-[15px] text-body">
            {op.payoutDate && (
              <>
                {op.releasedAt ? "Pagado el " : "Fecha estimada de pago: "}
                <strong className="font-medium text-ink">{longDate(op.releasedAt ?? op.payoutDate)}</strong>
              </>
            )}
          </p>
          <div className="-mr-3 flex flex-wrap gap-1">
            {mine && op.payoutDate && !op.releasedAt && <Button size="sm" variant="ghost" onClick={() => open("fecha")}>Cambiar fecha</Button>}
            {mine && back && (
              <Button size="sm" variant="ghost" onClick={() => open("volver")}>
                {back === "en_revision" ? "Reabrir evaluación" : `Volver a ${STATUS[back].label.toLowerCase()}`}
              </Button>
            )}
            {mine && op.taker && (
              <Button size="sm" variant="ghost" onClick={() => run(() => api.releaseOperation(me.id, op.id), "La soltaste. Ya la puede tomar otra persona.")}>Soltar operación</Button>
            )}
            {cancellable && (
              <Button size="sm" variant="ghost" onClick={() => open("cancelar")}>
                {me.role === "admin" ? "Eliminar operación" : "Cancelar solicitud"}
              </Button>
            )}
          </div>
        </div>
      )}

      {modal === "cambio" && <RequestDialog op={op} onClose={close} />}
      {modal === "aprobar" && (
        <Dialog title="Aprobar crédito" onClose={close}>
          <DialogForm submit="Aprobar crédito" onClose={close} onSubmit={() => finish(() => api.approve(me.id, op.id, date), "Crédito aprobado.")}>
            <Facts items={[["Cliente", op.client.name], ["Préstamo", money(op.amount, op.currency)], ["Plazo", `${op.term} meses`]]} />
            <Field label="Fecha estimada de pago" hint="La ven el cliente y la concesionaria. La podés cambiar después." className="mt-6">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </DialogForm>
        </Dialog>
      )}
      {modal === "rechazar" && (
        <Dialog title="Rechazar solicitud" onClose={close}>
          <DialogForm danger submit="Rechazar solicitud" onClose={close} onSubmit={() => finish(() => api.reject(me.id, op.id, text), "Solicitud rechazada.")}>
            <Field label="Motivo" hint="Lo va a leer el cliente. La concesionaria solo ve que fue rechazada.">
              <Textarea value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
          </DialogForm>
        </Dialog>
      )}
      {modal === "fecha" && (
        <Dialog title="Cambiar fecha de pago" onClose={close}>
          <DialogForm submit="Guardar fecha" onClose={close} onSubmit={() => finish(() => api.setPayoutDate(me.id, op.id, date), "Fecha actualizada.")}>
            <Field label="Fecha estimada de pago"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          </DialogForm>
        </Dialog>
      )}
      {modal === "inscribir" && (
        <Dialog title="Confirmar inscripción" onClose={close}>
          <DialogForm submit="Confirmar inscripción" onClose={close} onSubmit={() => finish(() => api.confirmRegistration(me.id, op.id, text), "Prenda inscripta.")}>
            <Field label="Número de inscripción de la prenda"><Input value={text} onChange={(e) => setText(e.target.value)} placeholder="RP-48210" /></Field>
          </DialogForm>
        </Dialog>
      )}
      {modal === "liberar" && (
        <Dialog title="Liberar dinero" onClose={close}>
          <DialogForm submit="Liberar dinero" onClose={close} onSubmit={() => finish(() => api.release(me.id, op.id), "Dinero liberado.")}>
            <Facts items={[["Monto", money(op.amount, op.currency)], ["Recibe", receiver], ["Prenda", op.registryNumber]]} />
            <p className="mt-6 text-body">Esta autorización no se puede deshacer.</p>
          </DialogForm>
        </Dialog>
      )}
      {modal === "volver" && back && (
        <Dialog title={back === "en_revision" ? "Reabrir evaluación" : `Volver a ${STATUS[back].label.toLowerCase()}`} onClose={close}>
          <DialogForm submit="Mover operación" onClose={close} onSubmit={() => finish(() => api.goBack(me.id, op.id), "La operación volvió a la etapa anterior.")}>
            <p className="text-body">El cliente y la concesionaria van a ver el cambio de estado en el historial.</p>
          </DialogForm>
        </Dialog>
      )}
      {modal === "cancelar" && (
        <Dialog title={me.role === "admin" ? "Eliminar operación" : "Cancelar solicitud"} onClose={close}>
          <DialogForm
            danger
            submit={me.role === "admin" ? "Eliminar operación" : "Cancelar solicitud"}
            onClose={close}
            onSubmit={async () => {
              const done = await run(() => api.cancelOperation(me.id, op.id), me.role === "admin" ? "Operación eliminada." : "Solicitud cancelada.");
              if (done.ok && keeps) return close();
              if (done.ok) router.replace(me.role === "cliente" ? "/cliente/solicitudes" : me.role === "admin" ? "/admin/operaciones" : ROLES[me.role].home);
            }}
          >
            <p className="text-body">
              {keeps
                ? `La solicitud ${op.code} del ${vehicleName(op)} no sigue adelante. Queda guardada como cancelada y no se puede reabrir.`
                : `Se borran la operación ${op.code} del ${vehicleName(op)}, sus documentos y su historial. No se puede deshacer.`}
            </p>
          </DialogForm>
        </Dialog>
      )}
    </Card>
  );
}
