"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, accessToken, isPassword } from "@/lib/access";

export async function enter(_previous: string | null, form: FormData): Promise<string | null> {
  const token = accessToken();
  if (!token) return "Falta configurar la contraseña en el servidor.";
  if (!isPassword(String(form.get("password") ?? ""))) return "La contraseña no es correcta.";

  (await cookies()).set(ACCESS_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect("/cliente");
}
