"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { usePlatform } from "@/components/platform-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Empty } from "@/components/ui/display";
import { cx } from "@/lib/format";
import { roleFromPath, ROLES } from "@/lib/roles";
import { RoleSwitcher } from "./role-switcher";

const BAR = "mx-auto flex h-18 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-8";

export function Shell({ children }: { children: ReactNode }) {
  const { data, me, switchUser } = usePlatform();
  const pathname = usePathname();
  const role = ROLES[me.role];
  const pathRole = roleFromPath(pathname);
  const other = pathRole && pathRole !== me.role ? pathRole : null;
  const otherUser = other && data.users.find((u) => u.role === other && u.active);

  const nav = (className: string) => (
    <nav aria-label="Principal" className={className}>
      {role.nav.map((item) => {
        const active = pathname === item.href || (item.href === "/cliente" && pathname === "/cliente/solicitar");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "rounded-full px-4 py-2 text-[15px] font-medium whitespace-nowrap transition-colors",
              active ? "bg-ink text-white" : "text-body hover:bg-field hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className={BAR}>
          <Link href={role.home} aria-label="Plata en Mano, inicio" className="shrink-0 rounded">
            <Logo className="h-9 w-auto" />
          </Link>
          {nav("hidden items-center gap-1 lg:flex")}
          <RoleSwitcher />
        </div>
        {nav("flex gap-1 overflow-x-auto [scrollbar-width:none] px-4 pb-3 sm:px-8 lg:hidden")}
      </header>
      <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-8 sm:py-12">
        {other ? (
          <Empty
            title={`Esta pantalla es del rol ${ROLES[other].label}`}
            action={
              <div className="flex flex-wrap justify-center gap-3">
                {otherUser && <Button onClick={() => switchUser(otherUser.id)}>Entrar como {ROLES[other].label}</Button>}
                <ButtonLink href={role.home} variant="outline">
                  Volver a mi inicio
                </ButtonLink>
              </div>
            }
          >
            Ahora estás viendo la plataforma como {role.label}.
          </Empty>
        ) : (
          children
        )}
      </main>
    </>
  );
}

/** Primer pintado, mientras se leen los datos. */
export function ShellFallback() {
  return (
    <>
      <div className="border-b border-line bg-white">
        <div className={BAR}>
          <Logo className="h-9 w-auto" />
          <span className="h-11 w-40 rounded-full bg-field" />
        </div>
      </div>
      <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-8 sm:py-12" aria-busy="true">
        <p className="sr-only">Cargando</p>
        <div className="h-12 w-80 max-w-full rounded-control bg-field" />
        <div className="mt-10 h-96 rounded-card bg-field" />
      </main>
    </>
  );
}
