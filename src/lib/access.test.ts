import { afterEach, expect, it, vi } from "vitest";
import { accessToken, hasAccess, isPassword } from "./access";

afterEach(() => vi.unstubAllEnvs());

it("acepta solo la contraseña configurada", () => {
  vi.stubEnv("NEXT_APP_PASSWORD", "clave-de-prueba");
  expect(isPassword("clave-de-prueba")).toBe(true);
  expect(isPassword("otra")).toBe(false);
  expect(isPassword("")).toBe(false);
});

it("acepta solo la cookie firmada y la vence si cambia la contraseña", () => {
  vi.stubEnv("NEXT_APP_PASSWORD", "clave-de-prueba");
  const cookie = accessToken()!;
  expect(cookie).not.toContain("clave-de-prueba");
  expect(hasAccess(cookie)).toBe(true);
  expect(hasAccess("clave-de-prueba")).toBe(false);
  expect(hasAccess(undefined)).toBe(false);
  vi.stubEnv("NEXT_APP_PASSWORD", "clave-nueva");
  expect(hasAccess(cookie)).toBe(false);
});

it("no deja entrar a nadie si falta la variable", () => {
  vi.stubEnv("NEXT_APP_PASSWORD", "");
  expect(isPassword("")).toBe(false);
  expect(hasAccess("")).toBe(false);
});
