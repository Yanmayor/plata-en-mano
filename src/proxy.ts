import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, ACCESS_PATH, hasAccess } from "@/lib/access";

/** Corre en el servidor antes de cada página: sin acceso, manda a pedir la contraseña. */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === ACCESS_PATH || hasAccess(request.cookies.get(ACCESS_COOKIE)?.value)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL(ACCESS_PATH, request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon\\.svg$).*)"],
};
