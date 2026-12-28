import { createHmac, timingSafeEqual } from "node:crypto";

/** Solo se usa en el servidor: la contraseña nunca llega al navegador. */
export const ACCESS_COOKIE = "pem_acceso";
export const ACCESS_PATH = "/ingresar";

const sign = (value: string) => createHmac("sha256", value).update("plata-en-mano:acceso").digest("hex");

/** Lo que se guarda en la cookie. Cambia si cambia la contraseña, y así vence los accesos anteriores. */
export function accessToken() {
  const password = process.env.NEXT_APP_PASSWORD;
  return password ? sign(password) : null;
}

function same(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Sin contraseña configurada no entra nadie. */
export function hasAccess(cookie: string | undefined) {
  const token = accessToken();
  return !!token && !!cookie && same(cookie, token);
}

export const isPassword = (attempt: string) => hasAccess(sign(attempt));
