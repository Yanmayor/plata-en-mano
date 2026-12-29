"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isValidEmail } from "@/lib/domain/validation";
import { ROLES, ROLE_LIST } from "@/lib/roles";
import { MIN_PASSWORD } from "@/lib/services/platform";
import { ensureProfile } from "@/lib/session";
import { adminClient, sessionClient } from "@/lib/supabase/server";
import { TEST_ACCESS } from "@/lib/test-access";

export interface AccessState {
  error?: string;
  /** Se registró y falta que confirme el email. */
  sent?: boolean;
  /** Para no tener que escribirlos de nuevo si algo falla. La contraseña no vuelve. */
  email?: string;
  name?: string;
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "El email o la contraseña no son correctos.",
  email_not_confirmed: "Primero confirmá tu email con el enlace que te mandamos.",
  weak_password: "La contraseña es muy fácil de adivinar. Probá con otra.",
  over_request_rate_limit: "Hiciste muchos intentos. Esperá unos minutos y probá de nuevo.",
  over_email_send_rate_limit: "Se enviaron muchos mails seguidos. Esperá un rato y probá de nuevo.",
  email_address_not_authorized: "Todavía no podemos enviar mails a esa dirección.",
  signup_disabled: "El registro está cerrado por ahora.",
};
const explain = (code: string | undefined) => MESSAGES[code ?? ""] ?? "No pudimos completar el pedido. Probá de nuevo.";

const read = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function signIn(_previous: AccessState, form: FormData): Promise<AccessState> {
  const email = read(form, "email").trim().toLowerCase();
  const supabase = await sessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: read(form, "password") });
  if (error) return { error: explain(error.code), email };

  const me = await ensureProfile();
  if (!me) {
    await supabase.auth.signOut();
    return { error: "Tu usuario no está activo. Escribinos para volver a habilitarlo.", email };
  }
  redirect(ROLES[me.role].home);
}

/** Abre la sesión del usuario de ejemplo de un rol. En la página principal no hace nada. */
export async function signInAs(_previous: AccessState, form: FormData): Promise<AccessState> {
  if (!TEST_ACCESS) return { error: "Ingresá con tu contraseña." };
  const role = ROLE_LIST.find((r) => r === read(form, "role"));
  if (!role) return { error: explain(undefined) };

  const link = await adminClient().auth.admin.generateLink({ type: "magiclink", email: `${role}@example.com` });
  if (link.error) return { error: "No encontramos ese usuario de ejemplo. Cargalos con npm run db:seed." };
  const supabase = await sessionClient();
  const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.data.properties.hashed_token });
  if (error) return { error: explain(error.code) };
  redirect(ROLES[role].home);
}

export async function signUp(_previous: AccessState, form: FormData): Promise<AccessState> {
  const email = read(form, "email").trim().toLowerCase();
  const name = read(form, "name").trim();
  const password = read(form, "password");
  const fail = (error: string) => ({ error, email, name });
  if (name.length < 3) return fail("Ingresá tu nombre completo.");
  if (!isValidEmail(email)) return fail("El email no es válido.");
  if (password.length < MIN_PASSWORD) return fail(`La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres.`);

  const origin = (await headers()).get("origin");
  const supabase = await sessionClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name }, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return fail(explain(error.code));
  if (!data.session) return { sent: true, email };
  const me = await ensureProfile();
  redirect(me ? ROLES[me.role].home : "/ingresar");
}

export async function signOut() {
  await (await sessionClient()).auth.signOut({ scope: "local" });
  redirect("/ingresar");
}
