"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { usePlatform } from "@/components/platform-provider";
import { ButtonLink } from "@/components/ui/button";
import { Empty } from "@/components/ui/display";
import { cx } from "@/lib/format";
import { roleFromPath, ROLES } from "@/lib/roles";
import { UserMenu } from "./user-menu";

const BAR = "mx-auto flex h-18 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-8";

export function Shell({ children }: { children: ReactNode }) {
  const { me } = usePlatform();
  const pathname = usePathname();
  const role = ROLES[me.role];
  const pathRole = roleFromPath(pathname);
  const other = pathRole && pathRole !== me.role ? pathRole : null;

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
              "rounded-full px-4 py-2 lg:px-3 xl:px-4 text-[15px] font-medium whitespace-nowrap transition-colors",
              active ? "bg-ink text-white" : "text-body hover:bg-field hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const action = (className: string) =>
    role.action && (
      <ButtonLink href={role.action.href} size="sm" aria-current={pathname === role.action.href ? "page" : undefined} className={className}>
        <Plus aria-hidden /> {role.action.label}
      </ButtonLink>
    );

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className={BAR}>
          <Link href={role.home} aria-label="Plata en Mano, inicio" className="shrink-0 rounded">
            <Logo className="h-9 w-auto" />
          </Link>
          {nav("hidden items-center gap-1 lg:flex")}
          <div className="flex shrink-0 items-center gap-3">
            {action("max-lg:hidden lg:h-11")}
            <UserMenu />
          </div>
        </div>
        {/* En pantallas chicas las pestañas se deslizan y el botón queda fijo al lado. */}
        <div className="flex items-center gap-3 px-4 pb-3 sm:px-8 lg:hidden">
          {nav("flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]")}
          {action("shrink-0")}
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-8 sm:py-12">
        {other ? (
          <Empty
            title={`Esta pantalla es del rol ${ROLES[other].label}`}
            action={<ButtonLink href={role.home}>Volver a mi inicio</ButtonLink>}
          >
            Ingresaste como {role.label}.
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
