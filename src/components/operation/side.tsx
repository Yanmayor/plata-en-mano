"use client";

import { Mail, MessageCircle } from "lucide-react";
import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button, ButtonAnchor } from "@/components/ui/button";
import { Card, Facts } from "@/components/ui/display";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/ui/form";
import { acceptsChanges, sentByDealer } from "@/lib/domain/dealer-request";
import { professionOf } from "@/lib/domain/profession";
import type { Operation } from "@/lib/domain/types";
import { cx, dateTime, mailto, money, plate, SYMBOL, whatsapp } from "@/lib/format";
import type { OperationView } from "@/lib/selectors";
import { toVehicle, VehicleFields } from "./vehicle-fields";

export function Contact({ role, name, detail, phone, email, op }: { role: string; name: string; detail?: string | null; phone: string; email: string; op: Pick<Operation, "code"> }) {
  return (
    <div className="py-5 first:pt-0 last:pb-0">
      <p className="text-sm text-body">{role}</p>
      <p className="font-medium">{name}</p>
      {detail && <p className="text-sm">{detail}</p>}
      <p className="mt-1 text-sm wrap-anywhere text-body">{phone}<br />{email}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <ButtonAnchor size="sm" variant="outline" aria-label={`Escribir a ${name} por WhatsApp`} href={whatsapp(phone, `Hola, te escribo por la operación ${op.code} de Plata en Mano.`)}>
          <MessageCircle aria-hidden /> WhatsApp
        </ButtonAnchor>
        <ButtonAnchor size="sm" variant="outline" aria-label={`Escribir a ${name} por mail`} href={mailto(email, `Operación ${op.code} de Plata en Mano`)}>
          <Mail aria-hidden /> Mail
        </ButtonAnchor>
      </div>
    </div>
  );
}

export function Contacts({ op }: { op: OperationView }) {
  const { data, me } = usePlatform();
  const { settings } = data;
  const staff = me.role === "asesor" || me.role === "admin";
  return (
    <Card title="Contacto">
      <div className="divide-y divide-line">
        {me.role !== "asesor" &&
          (op.advisor ? (
            <Contact role={me.role === "admin" ? "Asesor" : "Tu asesor"} name={op.advisor.name} phone={op.advisor.phone} email={op.advisor.email} op={op} />
          ) : (
            <Contact role="Todavía sin asesor asignado" name="Plata en Mano" phone={settings.companyPhone} email={settings.companyEmail} op={op} />
          ))}
        {staff && <Contact role="Cliente" name={op.client.name} detail={professionOf(data.events, op.id)} phone={op.client.phone} email={op.client.email} op={op} />}
        {op.dealer && me.role !== "concesionaria" && <Contact role="Concesionaria" name={op.dealer.name} phone={op.dealer.phone} email={op.dealer.email} op={op} />}
      </div>
    </Card>
  );
}

export function VehicleCard({ op }: { op: OperationView }) {
  const { me, api, run } = usePlatform();
  const [editing, setEditing] = useState(false);
  const editable =
    acceptsChanges(op) &&
    // Lo que mandó la concesionaria se cambia desde el próximo paso o desde la lista.
    ((me.role === "concesionaria" && !sentByDealer(op)) || (me.role === "asesor" && op.advisorId === me.id));
  return (
    <Card title="El auto" action={editable && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Editar</Button>}>
      <Facts items={[["Marca", op.vehicle.brand], ["Modelo", op.vehicle.model], ["Año", op.vehicle.year], ["Patente", plate(op.vehicle.plate)], ["Valor", money(op.vehicleValue, op.currency)]]} />
      {editing && (
        <VehicleDialog
          op={op}
          onClose={() => setEditing(false)}
          onSave={async (input) => {
            if ((await run(() => api.updateVehicle(me.id, op.id, input), "Datos del auto actualizados.")).ok) setEditing(false);
          }}
        />
      )}
    </Card>
  );
}

function VehicleDialog({ op, onClose, onSave }: { op: OperationView; onClose(): void; onSave(input: { vehicle: Operation["vehicle"]; vehicleValue: number }): Promise<void> }) {
  const [draft, setDraft] = useState({ ...op.vehicle, year: String(op.vehicle.year), plate: op.vehicle.plate ?? "" });
  const [value, setValue] = useState<number | null>(op.vehicleValue);
  return (
    <Dialog title="Editar datos del auto" onClose={onClose}>
      <DialogForm submit="Guardar cambios" onClose={onClose} onSubmit={() => onSave({ vehicle: toVehicle(draft), vehicleValue: value ?? 0 })}>
        <VehicleFields value={draft} onValue={setDraft} plateRequired={op.type === "garantia"} />
        <Field label="Valor del auto" className="mt-5" hint={op.status === "en_revision" ? undefined : "El valor solo se cambia durante la revisión."}>
          <MoneyInput prefix={SYMBOL[op.currency]} value={value} onValue={setValue} disabled={op.status !== "en_revision"} />
        </Field>
      </DialogForm>
    </Dialog>
  );
}

const VISIBLE_EVENTS = 6;

export function History({ op }: { op: OperationView }) {
  const { data, me } = usePlatform();
  const [all, setAll] = useState(false);
  const staff = me.role === "asesor" || me.role === "admin";
  const events = data.events
    .map((event, i) => ({ ...event, i }))
    .filter((e) => e.operationId === op.id && (staff || !e.internal))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.i - a.i);
  return (
    <Card title="Historial">
      <ol>
        {events.slice(0, all ? undefined : VISIBLE_EVENTS).map((event) => (
          <li key={event.id} className="relative pb-5 pl-6 last:pb-0">
            <span className="absolute top-2 bottom-[-0.5rem] left-[4px] w-px bg-line [li:last-child>&]:hidden" aria-hidden />
            <span className={cx("absolute top-[7px] left-0 size-[9px] rounded-full ring-3 ring-white", event.status ? "bg-brand" : "bg-[#c3c9d3]")} aria-hidden />
            <p className={cx("text-[15px]", event.status && "font-medium")}>{event.message}</p>
            <p className="text-sm text-body">{dateTime(event.createdAt)} · {data.users.find((u) => u.id === event.actorId)?.name}</p>
          </li>
        ))}
      </ol>
      {events.length > VISIBLE_EVENTS && (
        <Button size="sm" variant="ghost" className="mt-3 -ml-4" onClick={() => setAll(!all)}>{all ? "Ver menos" : `Ver los ${events.length} movimientos`}</Button>
      )}
    </Card>
  );
}
