import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { ROLES } from "@/lib/roles";
import { ensureProfile } from "@/lib/session";
import { sessionClient } from "@/lib/supabase/server";

/** Llega acá quien toca el enlace del mail de confirmación. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const { error } = await (await sessionClient()).auth.exchangeCodeForSession(code);
    const me = error ? null : await ensureProfile();
    if (me) redirect(ROLES[me.role].home);
  }
  // Si abrió el mail en otro navegador, el email ya quedó confirmado y alcanza con ingresar.
  redirect(request.nextUrl.searchParams.has("error") ? "/ingresar?aviso=vencido" : "/ingresar?aviso=confirmado");
}
