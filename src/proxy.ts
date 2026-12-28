import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publishableKey, supabaseUrl } from "@/lib/supabase/env";

const OPEN = ["/ingresar", "/registro", "/auth/callback"];

/** Corre antes de cada página: renueva la sesión y, si no hay, manda a ingresar. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl(), publishableKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  // Las acciones comprueban la sesión por su cuenta y avisan en pantalla si venció.
  if (data || OPEN.includes(request.nextUrl.pathname) || request.headers.has("next-action")) return response;

  const redirect = NextResponse.redirect(new URL("/ingresar", request.url));
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon\\.svg$).*)"],
};
