import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ShellFallback } from "@/components/shell/shell";
import { ROLES } from "@/lib/roles";
import { currentUser } from "@/lib/session";

export default function Home() {
  return (
    <Suspense fallback={<ShellFallback />}>
      <GoHome />
    </Suspense>
  );
}

async function GoHome() {
  const me = await currentUser();
  redirect(me ? ROLES[me.role].home : "/ingresar");
  return null;
}
