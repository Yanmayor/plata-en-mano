import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { publishableKey, supabaseUrl } from "./env";
import { secretKey } from "./secret";

/** Actúa como la persona conectada: la base le aplica sus permisos (RLS). */
export async function sessionClient() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), publishableKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Al dibujar una página no se pueden escribir cookies. Las renueva proxy.ts.
        }
      },
    },
  });
}

/** Sin restricciones. Usar solo después de comprobar quién pide y qué puede hacer. */
export const adminClient = () =>
  createClient(supabaseUrl(), secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
