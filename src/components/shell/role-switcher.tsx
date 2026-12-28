"use client";

import { Check, ChevronDown } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import type { User } from "@/lib/domain/types";
import { cx } from "@/lib/format";
import { ROLE_LIST, ROLES } from "@/lib/roles";
import { canSee } from "@/lib/selectors";

export function RoleSwitcher() {
  const { data, me, switchUser } = usePlatform();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const pathname = usePathname();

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

  function enter(user: User) {
    setOpen(false);
    // Si la operación abierta también es de este usuario, se queda viéndola desde su lado.
    const id = pathname.match(/^\/operaciones\/(.+)$/)?.[1];
    const current = data.operations.find((op) => op.id === id);
    // En una sola transición, para no mostrar por un instante la pantalla del otro rol.
    startTransition(() => {
      switchUser(user.id);
      if (!current || !canSee(current, user)) router.push(ROLES[user.role].home);
    });
  }

  const people = data.users.filter((u) => u.role === me.role && u.active);
  const detail = (user: User) => data.dealers.find((d) => d.id === user.dealerId)?.name;

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="role-menu"
        onClick={() => setOpen(!open)}
        className="flex h-11 items-center gap-2.5 rounded-full border border-ink/15 bg-white pr-3.5 pl-4 text-left transition-colors hover:border-ink/40"
      >
        <span className="sr-only">Cambiar de rol. Ahora: </span>
        <span className="text-sm font-medium">{ROLES[me.role].label}</span>
        <span className="hidden max-w-36 truncate border-l border-line pl-2.5 text-sm text-body md:block">{me.name}</span>
        <ChevronDown className={cx("size-4 text-body transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id="role-menu" className="absolute right-0 z-40 mt-2 w-72 rounded-card border border-line bg-white p-2 shadow-float">
          <p className="px-3 pt-2 pb-1.5 text-[13px] text-body">Ver la plataforma como</p>
          {ROLE_LIST.map((role) => {
            const target = data.users.find((u) => u.role === role && u.active);
            const active = role === me.role;
            return (
              <button
                key={role}
                type="button"
                disabled={!target}
                aria-current={active || undefined}
                onClick={() => (active ? setOpen(false) : enter(target!))}
                className={cx(
                  "flex w-full items-center justify-between rounded-control px-3 py-2.5 text-left text-[15px] font-medium transition-colors",
                  active ? "bg-action text-white" : "hover:bg-field",
                )}
              >
                {ROLES[role].label}
                {active && <Check className="size-4.5" aria-hidden />}
              </button>
            );
          })}
          {people.length > 1 && (
            <div className="mt-2 border-t border-line pt-2">
              <p className="px-3 pt-1 pb-1.5 text-[13px] text-body">Persona</p>
              <div className="max-h-56 overflow-y-auto">
                {people.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    aria-current={user.id === me.id || undefined}
                    onClick={() => enter(user)}
                    className="flex w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left text-sm hover:bg-field"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{user.name}</span>
                      {detail(user) && <span className="block truncate text-[13px] text-body">{detail(user)}</span>}
                    </span>
                    {user.id === me.id && <Check className="size-4 shrink-0 text-brand" aria-hidden />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
