/**
 * Carga los datos de ejemplo en Supabase y crea un acceso por rol.
 *
 *   npm run db:seed
 *
 * Necesita SUPABASE_SECRET_KEY en .env.local. Las contraseñas se inventan en el
 * momento y quedan solo en usuarios-de-prueba.local.md, que git ignora.
 */
import { createHash, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { toRow } from "../src/lib/data/rows";
import { createSeed } from "../src/lib/data/seed";
import type { Role } from "../src/lib/domain/types";
import { ROLES } from "../src/lib/roles";
import { supabaseUrl } from "../src/lib/supabase/env";
import { secretKey } from "../src/lib/supabase/secret";

const OUTPUT = "usuarios-de-prueba.local.md";
const ACCOUNTS: Record<string, string> = {
  "u-lucia": "cliente@example.com",
  "u-norte": "concesionaria@example.com",
  "u-ana": "asesor@example.com",
  "u-admin": "admin@example.com",
};

const db = createClient(supabaseUrl(), secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`${step}: ${error.message}`);
}

/** Los datos de ejemplo usan ids como "u-ana". Siempre da el mismo uuid para el mismo id. */
function uuid(id: string): string {
  const h = createHash("sha256").update(`plata-en-mano:${id}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const REFERENCES = ["id", "clientId", "dealerId", "advisorId", "createdBy", "operationId", "actorId"];
const prepare = (row: object) =>
  toRow(Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value && REFERENCES.includes(key) ? uuid(value) : value])));

async function main() {
  const { count, error } = await db.from("operations").select("*", { count: "exact", head: true });
  check("No se pudo leer la base. ¿Ya corriste el SQL de supabase/migrations?", error);
  if (count) throw new Error("La base ya tiene operaciones. No se cargó nada, para no pisar datos.");

  const seed = createSeed(new Date());
  const users = seed.users.map((user) => ({ ...user, email: ACCOUNTS[user.id] ?? user.email }));

  const save = async (table: string, rows: object[]) =>
    check(`Al cargar ${table}`, (await db.from(table).upsert(rows.map(prepare))).error);
  await save("dealers", seed.dealers);
  await save("profiles", users);

  const { data: existing, error: listError } = await db.auth.admin.listUsers({ perPage: 1000 });
  check("Al leer los accesos", listError);
  const lines: string[] = [];
  for (const user of users.filter((u) => u.id in ACCOUNTS)) {
    const access = { email: user.email, password: randomBytes(9).toString("base64url"), email_confirm: true };
    const previous = existing.users.find((u) => u.email === user.email);
    const result = previous ? await db.auth.admin.updateUserById(previous.id, access) : await db.auth.admin.createUser(access);
    check(`Al crear el acceso de ${user.email}`, result.error);
    check("Al vincular el acceso", (await db.from("profiles").update({ auth_id: result.data.user!.id }).eq("id", uuid(user.id))).error);
    lines.push(`| ${ROLES[user.role as Role].label} | ${user.name} | ${user.email} | \`${access.password}\` |`);
  }
  writeFileSync(
    OUTPUT,
    `# Usuarios de prueba\n\nSolo en esta computadora: git ignora este archivo.\n\n| Rol | Nombre | Email | Contraseña |\n|---|---|---|---|\n${lines.join("\n")}\n`,
  );

  // Las operaciones van al final: si algo falla antes, se puede volver a correr.
  await save("operations", seed.operations);
  await save("documents", seed.documents);
  await save("events", seed.events);
  console.log(`Listo: ${users.length} usuarios, ${seed.operations.length} operaciones. Accesos en ${OUTPUT}.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
