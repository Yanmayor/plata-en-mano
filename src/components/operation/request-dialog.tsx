"use client";

import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { paymentOf, quote, repriced, tableFor } from "@/lib/domain/credit";
import { isPending } from "@/lib/domain/dealer-request";
import { exactMoney, money } from "@/lib/format";
import type { OperationView } from "@/lib/selectors";
import { QuoteFields } from "./quote-fields";
import { toVehicle, VehicleFields } from "./vehicle-fields";

/** Pendiente: edita el pedido. En proceso: el mismo formulario deja anotado el cambio que se pide. */
export function RequestDialog({ op, onClose }: { op: OperationView; onClose(): void }) {
  const { data, me, api, run } = usePlatform();
  const pending = isPending(op);
  const [vehicle, setVehicle] = useState({ ...op.vehicle, year: String(op.vehicle.year), plate: op.vehicle.plate ?? "" });
  const [draft, setDraft] = useState({
    type: op.type, currency: op.currency, amount: op.amount as number | null, vehicleValue: op.vehicleValue as number | null, term: op.term as number | null, clientType: op.clientType,
  });
  const [note, setNote] = useState("");

  const result = quote(draft, data.settings);
  const ready = result.status === "automatica" || result.status === "evaluacion";
  const payment = ready ? paymentOf(draft.amount!, repriced(op, draft.amount!, draft.term!, tableFor(data.dealerRates, op)), draft.term!) : 0;

  async function save() {
    const saved = await run(
      () => api.editRequest(me.id, op.id, { vehicle: toVehicle(vehicle), vehicleValue: draft.vehicleValue, amount: draft.amount, term: draft.term, clientType: draft.clientType, note }),
      pending ? "Pedido guardado." : "Listo. El cambio quedó anotado para tu asesor.",
    );
    if (saved.ok) onClose();
  }

  return (
    <Dialog wide title={pending ? "Editar pedido" : "Pedir un cambio"} onClose={onClose}>
      <DialogForm submit={pending ? "Guardar cambios" : "Pedir el cambio"} onClose={onClose} onSubmit={save}>
        {!pending && (
          <p className="mb-6 rounded-control bg-warn-soft px-4 py-3 text-[15px] text-warn">
            Este pedido ya lo está trabajando Plata en Mano. Lo que cambies acá queda anotado para tu asesor y el pedido original no se modifica.
          </p>
        )}
        <VehicleFields value={vehicle} onValue={setVehicle} plateRequired={false} />
        <div className="mt-6"><QuoteFields companies={op.clientType === "empresa"} value={draft} onValue={(next) => setDraft({ ...draft, ...next })} /></div>
        <p aria-live="polite" className="mt-5 rounded-control bg-brand-soft px-4 py-3 text-[15px]">
          {ready ? (
            <>
              {draft.term} cuotas de <strong className="font-medium">{exactMoney(payment, op.currency)}</strong>.{" "}
              {result.status === "automatica" ? "Está dentro del monto automático." : "Por el monto, la tiene que evaluar un asesor."}
            </>
          ) : result.status === "excede" ? (
            `Para este auto financiamos hasta ${money(result.maxAmount, op.currency)}.`
          ) : (
            "Completá el valor del auto, el monto y el plazo."
          )}
        </p>
        <Field label="¿Hay que corregir algo del cliente u otra cosa? (opcional)" hint="Queda anotado para tu asesor." className="mt-6">
          <Textarea maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </DialogForm>
    </Dialog>
  );
}
