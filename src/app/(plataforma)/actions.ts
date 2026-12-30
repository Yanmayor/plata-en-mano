"use server";

import { randomUUID } from "node:crypto";
import { findName } from "@/lib/client-name";
import { createSupabaseSource } from "@/lib/data/supabase-source";
import { isValidCuit, normalizeCuit } from "@/lib/domain/validation";
import type { Snapshot } from "@/lib/selectors";
import { checkFile, createPlatform, RuleError, type Platform } from "@/lib/services/platform";
import { currentUser, readSnapshot } from "@/lib/session";
import { BUCKET } from "@/lib/supabase/env";
import { adminClient } from "@/lib/supabase/server";

type Result<T> = { ok: true; value: T } | { ok: false; message: string };

const EXPIRED = "Tu sesión venció. Volvé a ingresar.";

async function attempt<T>(action: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await action() };
  } catch (error) {
    if (error instanceof RuleError) return { ok: false, message: error.message };
    console.error(error);
    return { ok: false, message: "No pudimos guardar el cambio. Probá de nuevo." };
  }
}

/**
 * Ejecuta un caso de uso y devuelve los datos actualizados. Quién lo pide sale
 * siempre de la sesión: el id que mande el navegador se descarta.
 */
export async function callPlatform(method: string, args: unknown[]): Promise<Result<{ value: unknown; snapshot: Snapshot }>> {
  return attempt(async () => {
    const me = await currentUser();
    if (!me) throw new RuleError(EXPIRED);
    const platform = createPlatform(createSupabaseSource(adminClient(), me.id));
    if (!Object.hasOwn(platform, method)) throw new RuleError("Esa acción no existe.");
    const action = platform[method as keyof Platform] as (...args: unknown[]) => Promise<unknown>;
    const value = await action(me.id, ...args.slice(1));
    // Pudo cambiar sus propios datos, así que se vuelve a leer todo.
    return { value, snapshot: await readSnapshot(me) };
  });
}

/** null cuando ya no hay sesión. */
export async function refreshPlatform(): Promise<Snapshot | null> {
  const me = await currentUser();
  return me && readSnapshot(me);
}

/** Nombre del cliente por CUIT, para la concesionaria que lo está cargando. No pide ningún informe. */
export async function findClientName(cuit: string): Promise<Result<string | null>> {
  return attempt(async () => {
    const me = await currentUser();
    if (!me) throw new RuleError(EXPIRED);
    if (me.role !== "concesionaria") throw new RuleError("Tu rol no permite hacer esto.");
    if (typeof cuit !== "string" || !isValidCuit(cuit)) throw new RuleError("El CUIT no es válido.");
    return findName(normalizeCuit(cuit));
  });
}

/** Permiso de un solo uso para que el navegador suba un archivo directo a Storage. */
export async function prepareUpload(file: { type: string; size: number }): Promise<Result<{ path: string; token: string }>> {
  return attempt(async () => {
    const me = await currentUser();
    if (!me) throw new RuleError(EXPIRED);
    checkFile(file);
    const { data, error } = await adminClient().storage.from(BUCKET).createSignedUploadUrl(`${me.id}/${randomUUID()}`);
    if (error) throw error;
    return { path: data.path, token: data.token };
  });
}
