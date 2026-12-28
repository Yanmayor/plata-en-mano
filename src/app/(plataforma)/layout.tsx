import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { PlatformProvider } from "@/components/platform-provider";
import { Shell, ShellFallback } from "@/components/shell/shell";
import { currentUser, readSnapshot } from "@/lib/session";

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Session>{children}</Session>
    </Suspense>
  );
}

async function Session({ children }: { children: ReactNode }) {
  const me = await currentUser();
  if (!me) redirect("/ingresar");
  // La key evita que quede en pantalla algo de quien usó antes este navegador.
  return (
    <PlatformProvider key={me.id} userId={me.id} initial={await readSnapshot(me)} fallback={<ShellFallback />}>
      <Suspense fallback={<ShellFallback />}>
        <Shell>{children}</Shell>
      </Suspense>
    </PlatformProvider>
  );
}
