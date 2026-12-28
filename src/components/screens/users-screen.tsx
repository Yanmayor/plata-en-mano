"use client";

import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Badge, Empty, PageHeader } from "@/components/ui/display";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Chips, Field, Input, Select } from "@/components/ui/form";
import { isOpen } from "@/lib/domain/pipeline";
import type { ClientType, Role, User } from "@/lib/domain/types";
import { cuit } from "@/lib/format";
import { CLIENT_TYPES, ROLE_LIST, ROLES } from "@/lib/roles";
import type { UserInput } from "@/lib/services/platform";

type Modal = { kind: "form"; user: User | null } | { kind: "suspender" | "eliminar"; user: User } | null;

export function UsersScreen() {
  const { data, me, api, run } = usePlatform();
  const [filter, setFilter] = useState<Role | "todos">("todos");
  const [modal, setModal] = useState<Modal>(null);
  const close = () => setModal(null);
  const users = data.users.filter((u) => filter === "todos" || u.role === filter).sort((a, b) => a.name.localeCompare(b.name));
  const openOps = (user: User) => data.operations.filter((op) => op.advisorId === user.id && isOpen(op.status)).length;

  return (
    <>
      <PageHeader title="Usuarios" action={<Button onClick={() => setModal({ kind: "form", user: null })}>Agregar usuario</Button>}>
        Quién entra a la plataforma y con qué rol.
      </PageHeader>
      <div className="mb-5">
        <Chips<Role | "todos">
          label="Filtrar por rol"
          hideLabel
          size="sm"
          value={filter}
          onValue={setFilter}
          options={[{ value: "todos", label: `Todos ${data.users.length}` }, ...ROLE_LIST.map((r) => ({ value: r, label: `${ROLES[r].label} ${data.users.filter((u) => u.role === r).length}` }))]}
        />
      </div>
      {users.length === 0 ? (
        <Empty title="No hay usuarios con este rol">Agregá uno para que pueda entrar a la plataforma.</Empty>
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-white shadow-card">
          {users.map((user) => (
            <li key={user.id} className="grid items-center gap-x-6 gap-y-3 p-5 md:grid-cols-[1.3fr_1fr_7rem_17rem]">
              <div className="min-w-0">
                <p className="font-medium">{user.name}{user.id === me.id && <span className="font-normal text-body"> (vos)</span>}</p>
                <p className="truncate text-sm text-body">{user.email}</p>
              </div>
              <div className="text-[15px]">
                <p>{ROLES[user.role].label}</p>
                <p className="text-sm text-body">{user.cuit ? cuit(user.cuit) : (data.dealers.find((d) => d.id === user.dealerId)?.name ?? user.phone)}</p>
              </div>
              <div><Badge tone={user.active ? "ok" : "idle"}>{user.active ? "Activo" : "Suspendido"}</Badge></div>
              <div className="-ml-4 flex md:ml-0 md:justify-end">
                <Button size="sm" variant="ghost" aria-label={`Editar a ${user.name}`} onClick={() => setModal({ kind: "form", user })}>Editar</Button>
                {user.id !== me.id && (
                  <>
                    <Button size="sm" variant="ghost" aria-label={`${user.active ? "Suspender" : "Activar"} a ${user.name}`} onClick={() => (user.active ? setModal({ kind: "suspender", user }) : run(() => api.setUserActive(me.id, user.id, true), "Usuario activado."))}>
                      {user.active ? "Suspender" : "Activar"}
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Eliminar a ${user.name}`} onClick={() => setModal({ kind: "eliminar", user })}>Eliminar</Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {modal?.kind === "form" && (
        <UserForm
          user={modal.user}
          role={filter === "todos" ? "asesor" : filter}
          onClose={close}
          onSave={async (input) => {
            if ((await run(() => api.saveUser(me.id, input, modal.user?.id), modal.user ? "Usuario actualizado." : "Usuario agregado.")).ok) close();
          }}
        />
      )}
      {modal?.kind === "suspender" && (
        <Dialog title={`Suspender a ${modal.user.name}`} onClose={close}>
          <DialogForm danger submit="Suspender usuario" onClose={close} onSubmit={async () => (await run(() => api.setUserActive(me.id, modal.user.id, false), "Usuario suspendido.")).ok && close()}>
            <p className="text-body">
              No va a poder entrar hasta que lo actives de nuevo.
              {openOps(modal.user) > 0 && ` Sus ${openOps(modal.user)} operaciones en curso vuelven a la cola para que las tome otro asesor.`}
            </p>
          </DialogForm>
        </Dialog>
      )}
      {modal?.kind === "eliminar" && (
        <Dialog title={`Eliminar a ${modal.user.name}`} onClose={close}>
          <DialogForm danger submit="Eliminar usuario" onClose={close} onSubmit={async () => (await run(() => api.deleteUser(me.id, modal.user.id), "Usuario eliminado.")).ok && close()}>
            <p className="text-body">No se puede deshacer. Si ya tiene operaciones a su nombre, hay que suspenderlo.</p>
          </DialogForm>
        </Dialog>
      )}
    </>
  );
}

function UserForm({ user, role, onClose, onSave }: { user: User | null; role: Role; onClose(): void; onSave(input: UserInput): Promise<void> }) {
  const { data, me } = usePlatform();
  const [form, setForm] = useState<UserInput>(
    user
      ? { role: user.role, name: user.name, email: user.email, phone: user.phone, dealerId: user.dealerId, cuit: user.cuit && cuit(user.cuit), clientType: user.clientType }
      : { role, name: "", email: "", phone: "", dealerId: null, cuit: null, clientType: null },
  );
  const set = (patch: Partial<UserInput>) => setForm({ ...form, ...patch });
  return (
    <Dialog title={user ? "Editar usuario" : "Agregar usuario"} onClose={onClose}>
      <DialogForm submit={user ? "Guardar cambios" : "Agregar usuario"} onClose={onClose} onSubmit={() => onSave(form)}>
        <div className="space-y-5">
          <Field label="Rol">
            <Select value={form.role} disabled={user?.id === me.id} onChange={(e) => set({ role: e.target.value as Role })}>
              {ROLE_LIST.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
            </Select>
          </Field>
          <Field label="Nombre"><Input value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} /></Field>
          <Field label="Celular"><Input type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
          <Field
            label={user ? "Contraseña nueva" : "Contraseña inicial"}
            hint={user ? "Dejala vacía para no cambiarla." : "Al menos 8 caracteres. Pasásela a la persona por un medio seguro."}
          >
            <Input type="password" autoComplete="new-password" value={form.password ?? ""} onChange={(e) => set({ password: e.target.value })} />
          </Field>
          {form.role === "concesionaria" && (
            <Field label="Concesionaria">
              <Select value={form.dealerId ?? ""} onChange={(e) => set({ dealerId: e.target.value || null })}>
                <option value="">Elegí una</option>
                {data.dealers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
          )}
          {form.role === "cliente" && (
            <>
              <Field label="CUIT o CUIL"><Input inputMode="numeric" value={form.cuit ?? ""} onChange={(e) => set({ cuit: e.target.value })} placeholder="20-12345678-9" /></Field>
              <Field label="Tipo de cliente">
                <Select value={form.clientType ?? "particular"} onChange={(e) => set({ clientType: e.target.value as ClientType })}>
                  {Object.entries(CLIENT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </Field>
            </>
          )}
        </div>
      </DialogForm>
    </Dialog>
  );
}
