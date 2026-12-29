"use client";

import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Empty, PageHeader } from "@/components/ui/display";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import type { Dealer } from "@/lib/domain/types";
import { cuit } from "@/lib/format";
import { DealerRatesDialog } from "./dealer-rates-dialog";
import type { DealerInput } from "@/lib/services/platform";

type Modal = { kind: "form"; dealer: Dealer | null } | { kind: "tasas" | "suspender" | "eliminar"; dealer: Dealer } | null;

export function DealersScreen() {
  const { data, me, api, run } = usePlatform();
  const [modal, setModal] = useState<Modal>(null);
  const close = () => setModal(null);
  const dealers = [...data.dealers].sort((a, b) => a.name.localeCompare(b.name));
  const count = (id: string) => data.operations.filter((op) => op.dealerId === id).length;

  return (
    <>
      <PageHeader title="Concesionarias" action={<Button onClick={() => setModal({ kind: "form", dealer: null })}>Dar de alta</Button>}>
        Las que pueden pedir financiación para sus clientes.
      </PageHeader>
      {dealers.length === 0 ? (
        <Empty title="Todavía no hay concesionarias">Dá de alta la primera para que pueda enviar solicitudes.</Empty>
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-white shadow-card">
          {dealers.map((dealer) => (
            <li key={dealer.id} className="grid items-center gap-x-6 gap-y-3 p-5 md:grid-cols-[1.2fr_1.2fr_7rem_7rem_auto]">
              <div>
                <p className="font-medium">{dealer.name}</p>
                <p className="text-sm text-body">{dealer.city} · {cuit(dealer.cuit)}</p>
              </div>
              <div className="min-w-0 text-sm text-body">
                <p className="truncate">{dealer.email}</p>
                <p>{dealer.phone}</p>
              </div>
              <p className="text-[15px]">{count(dealer.id) === 1 ? "1 operación" : `${count(dealer.id)} operaciones`}</p>
              <div><Badge tone={dealer.active ? "ok" : "idle"}>{dealer.active ? "Activa" : "Suspendida"}</Badge></div>
              <div className="-ml-4 flex flex-wrap md:ml-0 md:justify-end">
                <ButtonLink size="sm" variant="ghost" href={`/admin/concesionarias/${dealer.id}`} aria-label={`Cuenta de ${dealer.name}`}>Cuenta</ButtonLink>
                <Button size="sm" variant="ghost" aria-label={`Editar ${dealer.name}`} onClick={() => setModal({ kind: "form", dealer })}>Editar</Button>
                <Button size="sm" variant="ghost" aria-label={`Tasas de ${dealer.name}`} onClick={() => setModal({ kind: "tasas", dealer })}>Tasas</Button>
                <Button size="sm" variant="ghost" aria-label={`${dealer.active ? "Suspender" : "Activar"} ${dealer.name}`} onClick={() => (dealer.active ? setModal({ kind: "suspender", dealer }) : run(() => api.setDealerActive(me.id, dealer.id, true), "Concesionaria activada."))}>
                  {dealer.active ? "Suspender" : "Activar"}
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Eliminar ${dealer.name}`} onClick={() => setModal({ kind: "eliminar", dealer })}>Eliminar</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {modal?.kind === "form" && (
        <DealerForm
          dealer={modal.dealer}
          onClose={close}
          onSave={async (input, contact, password) => {
            const { dealer } = modal;
            const saved = await run<unknown>(
              () => (dealer ? api.updateDealer(me.id, dealer.id, input) : api.createDealer(me.id, input, contact, password)),
              dealer ? "Concesionaria actualizada." : "Concesionaria dada de alta.",
            );
            if (saved.ok) close();
          }}
        />
      )}
      {modal?.kind === "tasas" && <DealerRatesDialog dealer={modal.dealer} onClose={close} />}
      {modal?.kind === "suspender" && (
        <Dialog title={`Suspender ${modal.dealer.name}`} onClose={close}>
          <DialogForm danger submit="Suspender concesionaria" onClose={close} onSubmit={async () => (await run(() => api.setDealerActive(me.id, modal.dealer.id, false), "Concesionaria suspendida.")).ok && close()}>
            <p className="text-body">Sus usuarios no van a poder entrar ni enviar solicitudes. Las operaciones en curso siguen con su asesor.</p>
          </DialogForm>
        </Dialog>
      )}
      {modal?.kind === "eliminar" && (
        <Dialog title={`Eliminar ${modal.dealer.name}`} onClose={close}>
          <DialogForm danger submit="Eliminar concesionaria" onClose={close} onSubmit={async () => (await run(() => api.deleteDealer(me.id, modal.dealer.id), "Concesionaria eliminada.")).ok && close()}>
            <p className="text-body">Se eliminan también sus usuarios. No se puede deshacer. Si ya tiene operaciones, hay que suspenderla.</p>
          </DialogForm>
        </Dialog>
      )}
    </>
  );
}

function DealerForm({ dealer, onClose, onSave }: { dealer: Dealer | null; onClose(): void; onSave(input: DealerInput, contact: string, password: string): Promise<void> }) {
  const [form, setForm] = useState<DealerInput>(
    dealer ? { name: dealer.name, cuit: cuit(dealer.cuit), city: dealer.city, email: dealer.email, phone: dealer.phone } : { name: "", cuit: "", city: "", email: "", phone: "" },
  );
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const input = (key: keyof DealerInput, label: string, props: React.ComponentProps<"input"> = {}) => (
    <Field label={label}><Input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} /></Field>
  );
  return (
    <Dialog wide title={dealer ? "Editar concesionaria" : "Dar de alta una concesionaria"} onClose={onClose}>
      <DialogForm submit={dealer ? "Guardar cambios" : "Dar de alta"} onClose={onClose} onSubmit={() => onSave(form, contact, password)}>
        <div className="grid gap-5 sm:grid-cols-2">
          {input("name", "Nombre")}
          {input("cuit", "CUIT", { inputMode: "numeric", placeholder: "30-12345678-9" })}
          {input("city", "Localidad")}
          {input("phone", "Celular", { type: "tel" })}
          {input("email", "Email", { type: "email" })}
          {!dealer && (
            <>
              <Field label="Persona de contacto" hint="Se crea su usuario con este email."><Input value={contact} onChange={(e) => setContact(e.target.value)} /></Field>
              <Field label="Contraseña inicial" hint="Al menos 8 caracteres.">
                <Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            </>
          )}
        </div>
      </DialogForm>
    </Dialog>
  );
}
