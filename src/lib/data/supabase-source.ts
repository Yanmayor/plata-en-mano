import type { SupabaseClient } from "@supabase/supabase-js";
import { RuleError } from "../services/platform";
import { BUCKET } from "../supabase/env";
import { simulatedBureau } from "./bureau";
import { fromRow, toRow } from "./rows";
import type { Collection, DataSource } from "./source";

/** Supabase devuelve hasta 1000 filas por pedido. */
const PAGE = 1000;

function check(error: { code?: string; message: string } | null) {
  if (!error) return;
  if (error.code === "23505") throw new RuleError("Ya existe un registro con esos datos. Actualizá la página y probá de nuevo.");
  throw new Error(`Supabase: ${error.message}`);
}

function table<T extends { id: string }>(db: SupabaseClient, name: string): Collection<T> {
  return {
    list: async () => {
      const rows: T[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db.from(name).select("*").order("created_at").order("id").range(from, from + PAGE - 1);
        check(error);
        rows.push(...data!.map((row) => fromRow<T>(row)));
        if (data!.length < PAGE) return rows;
      }
    },
    get: async (id) => {
      const { data, error } = await db.from(name).select("*").eq("id", id).maybeSingle();
      check(error);
      return data && fromRow<T>(data);
    },
    create: async (input) => {
      const { data, error } = await db.from(name).insert(toRow(input)).select().single();
      check(error);
      return fromRow<T>(data);
    },
    update: async (id, patch) => {
      const { data, error } = await db.from(name).update(toRow(patch)).eq("id", id).select().single();
      check(error);
      return fromRow<T>(data);
    },
    updateIf: async (id, current, patch) => {
      let query = db.from(name).update(toRow(patch)).eq("id", id);
      for (const [key, value] of Object.entries(toRow(current))) query = value === null ? query.is(key, null) : query.eq(key, value);
      const { data, error } = await query.select("id");
      check(error);
      return data!.length > 0;
    },
    remove: async (id) => check((await db.from(name).delete().eq("id", id)).error),
  };
}

/** `folder` es la carpeta de quien está cargando archivos: solo puede usar los suyos. */
export function createSupabaseSource(db: SupabaseClient, folder: string): DataSource {
  const authIdOf = async (userId: string): Promise<string | null> => {
    const { data, error } = await db.from("profiles").select("auth_id").eq("id", userId).single();
    check(error);
    return data!.auth_id;
  };

  return {
    users: table(db, "profiles"),
    dealers: table(db, "dealers"),
    dealerRates: table(db, "dealer_rates"),
    operations: table(db, "operations"),
    documents: table(db, "documents"),
    events: table(db, "events"),
    settings: table(db, "settings"),
    files: {
      confirm: async (upload) => {
        const { data } = upload.path.startsWith(`${folder}/`)
          ? await db.storage.from(BUCKET).info(upload.path)
          : { data: null };
        if (!data) throw new RuleError("No encontramos el archivo. Volvé a subirlo.");
        return { ...upload, size: data.size ?? upload.size };
      },
      remove: async (path) => check((await db.storage.from(BUCKET).remove([path])).error),
    },
    accounts: {
      save: async (userId, { email, password }) => {
        const authId = await authIdOf(userId);
        if (!authId && !password) return;
        const access = { email, email_confirm: true, ...(password && { password }) };
        const { data, error } = authId
          ? await db.auth.admin.updateUserById(authId, access)
          : await db.auth.admin.createUser(access);
        if (error?.code === "email_exists") throw new RuleError("Ya hay un acceso creado con ese email.");
        if (error?.code === "weak_password") throw new RuleError("La contraseña es muy fácil de adivinar. Probá con otra.");
        check(error);
        if (!authId) check((await db.from("profiles").update({ auth_id: data.user!.id }).eq("id", userId)).error);
      },
      remove: async (userId) => {
        const authId = await authIdOf(userId);
        if (authId) check((await db.auth.admin.deleteUser(authId)).error);
      },
    },
    bureau: simulatedBureau,
  };
}
