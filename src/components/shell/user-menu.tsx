"use client";

import { ChevronDown, LogOut } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { signInAs, signOut } from "@/app/ingresar/actions";
import { usePlatform } from "@/components/platform-provider";
import { cx } from "@/lib/format";
import { ROLES, ROLE_LIST } from "@/lib/roles";
import { TEST_ACCESS } from "@/lib/test-access";

export function UserMenu() {
  const { data, me } = usePlatform();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dealer = data.dealers.find((d) => d.id === me.dealerId);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="user-menu"
        onClick={() => setOpen(!open)}
        className="flex h-11 items-center gap-2.5 rounded-full border border-ink/15 bg-white pr-3.5 pl-4 text-left transition-colors hover:border-ink/40"
      >
        <span className="sr-only">Tu cuenta: </span>
        <span className="text-sm font-medium">{ROLES[me.role].label}</span>
        <span className="hidden max-w-36 truncate border-l border-line pl-2.5 text-sm text-body md:block lg:hidden xl:block">{me.name}</span>
        <ChevronDown className={cx("size-4 text-body transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id="user-menu" className="absolute right-0 z-40 mt-2 w-72 rounded-card border border-line bg-white p-2 shadow-float">
          <div className="px-3 pt-2 pb-3">
            <p className="truncate font-medium">{me.name}</p>
            <p className="truncate text-sm text-body">{me.email}</p>
            {dealer && <p className="truncate text-sm text-body">{dealer.name}</p>}
          </div>
          {TEST_ACCESS && <SwitchRole />}
          <form action={signOut} className="border-t border-line pt-2">
            <button type="submit" className="flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-[15px] font-medium transition-colors hover:bg-field">
              <LogOut className="size-4.5" aria-hidden /> Cerrar sesión
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Cambia de usuario de ejemplo sin pasar por el ingreso, solo en las versiones de prueba. */
function SwitchRole() {
  const { me } = usePlatform();
  const [state, action, pending] = useActionState(signInAs, {});
  return (
    <form action={action} className="border-t border-line py-2">
      <p className="px-3 pt-1 pb-1.5 text-sm text-body">{pending ? "Cambiando…" : "Ver como"}</p>
      {ROLE_LIST.filter((role) => role !== me.role).map((role) => (
        <button key={role} type="submit" name="role" value={role} disabled={pending} className="block w-full rounded-control px-3 py-2 text-left text-[15px] font-medium transition-colors hover:bg-field disabled:opacity-50">
          {ROLES[role].label}
        </button>
      ))}
      {state.error && <p role="alert" className="px-3 pt-1 text-sm text-bad">{state.error}</p>}
    </form>
  );
}
