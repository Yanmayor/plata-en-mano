import "server-only";
import { connection } from "next/server";
import { fromRow } from "./data/rows";
import { createSupabaseSource } from "./data/supabase-source";
import { documentKindsFor } from "./domain/pipeline";
import type { Currency, User } from "./domain/types";
import type { Snapshot } from "./selectors";
import { adminClient, sessionClient } from "./supabase/server";

/** Persona conectada y activa. El rol sale de la base, nunca del navegador. */
export async function currentUser(): Promise<User | null> {
  // La sesión depende de la hora (puede vencer), así que nunca se prepara de antemano.
  await connection();
  const { data } = await (await sessionClient()).auth.getClaims();
  if (!data) return null;
  const { data: row, error } = await adminClient().from("profiles").select("*").eq("auth_id", data.claims.sub).maybeSingle();
  if (error) throw new Error(`Supabase: ${error.message}`);
  return row?.active ? fromRow<User>(row) : null;
}

/**
 * Primer ingreso: le arma el perfil a quien se registró. Siempre como cliente;
 * los demás roles los asigna un admin.
 */
export async function ensureProfile(): Promise<User | null> {
  const { data } = await (await sessionClient()).auth.getUser();
  const account = data.user;
  if (!account?.email) return null;

  const db = adminClient();
  const existing = await db.from("profiles").select("id").eq("auth_id", account.id).maybeSingle();
  if (existing.error) throw new Error(`Supabase: ${existing.error.message}`);
  if (!existing.data && account.email_confirmed_at) {
    // Si una concesionaria ya lo había cargado, se queda con ese perfil y sus operaciones.
    const linked = await db
      .from("profiles")
      .update({ auth_id: account.id })
      .eq("email", account.email)
      .eq("role", "cliente")
      .is("auth_id", null)
      .select("id");
    if (linked.error) throw new Error(`Supabase: ${linked.error.message}`);
    if (linked.data.length === 0) {
      const name = String(account.user_metadata.name ?? "").trim().slice(0, 120) || account.email;
      const { error } = await db
        .from("profiles")
        .insert({ auth_id: account.id, email: account.email, name, role: "cliente", client_type: "particular" });
      if (error) throw new Error(`Supabase: ${error.message}`);
    }
  }
  return currentUser();
}

/** La plataforma trabaja solo en dólares. Lo que haya en pesos sigue en la base, pero no se muestra. */
const CURRENCY: Currency = "USD";

/** Todo lo que la persona puede ver. Lo filtra la base con sus permisos. */
export async function readSnapshot(me: User): Promise<Snapshot> {
  const ds = createSupabaseSource(await sessionClient(), me.id);
  const [users, dealers, dealerRates, allOperations, documents, events, settings] = await Promise.all([
    ds.users.list(),
    ds.dealers.list(),
    ds.dealerRates.list(),
    ds.operations.list(),
    ds.documents.list(),
    ds.events.list(),
    ds.settings.list(),
  ]);
  const operations = allOperations.filter((op) => op.currency === CURRENCY);
  const shown = new Set(operations.map((op) => op.id));
  const order = documentKindsFor("compra");
  return {
    users,
    dealers,
    dealerRates,
    operations,
    // El archivo es privado: el enlace pasa por el servidor, que comprueba el permiso.
    documents: documents
      .filter((doc) => shown.has(doc.operationId))
      .map((doc) => ({ ...doc, fileUrl: doc.fileUrl && `/archivos/${doc.id}` }))
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)),
    events: events.filter((event) => shown.has(event.operationId)),
    settings: { ...settings[0], currencies: [CURRENCY] },
    now: new Date(),
  };
}
