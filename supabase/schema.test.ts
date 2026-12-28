import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";

/* Corre el SQL real en un Postgres en memoria, con lo mínimo que aporta Supabase. */
const db = new PGlite();
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [CLIENT, OTHER, DEALER_A, DEALER_B, ADVISOR, ADVISOR_2, ADMIN, SUSPENDED] = [1, 2, 3, 4, 5, 6, 7, 8].map(id);
const [NORTE, COSTA] = [21, 22].map(id);
const [MINE, OTHERS, QUEUE] = [31, 32, 33].map(id);

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    grant usage on schema auth to authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table storage.buckets (id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  `);
  for (const file of readdirSync("supabase/migrations").sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  await db.exec(`
    insert into auth.users select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid from generate_series(1, 8) n;
    insert into dealers (id, name, cuit, city, email, phone) values
      ('${NORTE}', 'Norte', '30000000001', 'x', 'n@x', '1'), ('${COSTA}', 'Costa', '30000000002', 'x', 'c@x', '1');
    insert into dealer_rates (dealer_id, pricing) values ('${NORTE}', '{"n": 1}'), ('${COSTA}', '{"n": 2}');
    insert into profiles (id, auth_id, role, name, email, dealer_id, active) values
      ('${CLIENT}', '${CLIENT}', 'cliente', 'Cliente', 'a@x', null, true),
      ('${OTHER}', '${OTHER}', 'cliente', 'Otro', 'b@x', null, true),
      ('${DEALER_A}', '${DEALER_A}', 'concesionaria', 'A', 'c@x', '${NORTE}', true),
      ('${DEALER_B}', '${DEALER_B}', 'concesionaria', 'B', 'd@x', '${COSTA}', true),
      ('${ADVISOR}', '${ADVISOR}', 'asesor', 'Asesor', 'e@x', null, true),
      ('${ADVISOR_2}', '${ADVISOR_2}', 'asesor', 'Asesor 2', 'f@x', null, true),
      ('${ADMIN}', '${ADMIN}', 'admin', 'Admin', 'g@x', null, true),
      ('${SUSPENDED}', '${SUSPENDED}', 'admin', 'Suspendido', 'h@x', null, false);
    insert into operations (id, code, type, currency, vehicle_value, requested_amount, amount, term, monthly_rate, client_type,
      vehicle_brand, vehicle_model, vehicle_year, client_id, dealer_id, advisor_id, created_by) values
      ('${MINE}', '1', 'compra', 'USD', 100, 40, 40, 9, 3, 'particular', 'x', 'x', 2020, '${CLIENT}', '${NORTE}', '${ADVISOR}', '${CLIENT}'),
      ('${OTHERS}', '2', 'compra', 'USD', 100, 40, 40, 9, 3, 'particular', 'x', 'x', 2020, '${OTHER}', '${COSTA}', '${ADVISOR_2}', '${OTHER}'),
      ('${QUEUE}', '3', 'compra', 'USD', 100, 40, 40, 9, 3, 'particular', 'x', 'x', 2020, '${OTHER}', null, null, '${OTHER}');
    insert into documents (operation_id, kind) select id, 'dni' from operations;
    insert into events (operation_id, message, internal, actor_id) values
      ('${MINE}', 'visible', false, '${CLIENT}'), ('${MINE}', 'interno', true, '${ADVISOR}');
  `);
}, 30_000);

async function as(user: string, sql: string, role = "authenticated") {
  await db.exec(`set test.uid = '${user}'; set role ${role};`);
  try {
    return (await db.query<Record<string, string>>(sql)).rows.map((row) => Object.values(row)[0]);
  } finally {
    await db.exec("reset role");
  }
}

it.each([
  ["cliente", CLIENT, ["1"], 1, 1],
  ["concesionaria", DEALER_A, ["1"], 0, 1],
  ["asesor", ADVISOR, ["1", "3"], 2, 2],
  ["admin", ADMIN, ["1", "2", "3"], 3, 2],
  ["suspendido", SUSPENDED, [], 0, 0],
])("%s ve solo lo suyo", async (_name, user, codes, documents, events) => {
  expect(await as(user, "select code from operations order by code")).toEqual(codes);
  expect(await as(user, "select id from documents")).toHaveLength(documents);
  expect(await as(user, "select id from events")).toHaveLength(events);
});

it("cada persona ve solo a quienes participan de sus operaciones", async () => {
  const people = (user: string) => as(user, "select name from profiles order by name");
  expect(await people(CLIENT)).toEqual(["Asesor", "Cliente"]);
  expect(await people(DEALER_B)).toEqual(["Asesor 2", "B", "Otro"]);
  expect(await people(ADMIN)).toHaveLength(8);
  expect(await people(SUSPENDED)).toEqual([]);
});

it("cada concesionaria ve solo sus tasas y los clientes ninguna", async () => {
  const rates = (user: string) => as(user, "select pricing->>'n' from dealer_rates order by 1");
  expect(await rates(DEALER_A)).toEqual(["1"]);
  expect(await rates(DEALER_B)).toEqual(["2"]);
  expect(await rates(CLIENT)).toEqual([]);
  expect(await rates(SUSPENDED)).toEqual([]);
  expect(await rates(ADVISOR)).toEqual(["1", "2"]);
  await expect(as(DEALER_A, "update dealer_rates set pricing = '{}'")).rejects.toThrow("permission denied");
  await expect(as("", "select id from dealer_rates", "anon")).rejects.toThrow("permission denied");
});

it("nadie escribe directo ni lee sin sesión", async () => {
  await expect(as(CLIENT, "update profiles set role = 'admin'")).rejects.toThrow("permission denied");
  await expect(as(ADMIN, "update operations set status = 'aprobada'")).rejects.toThrow("permission denied");
  await expect(as(CLIENT, "insert into events (operation_id, message, actor_id) select id, 'x', client_id from operations")).rejects.toThrow("permission denied");
  await expect(as("", "select id from settings", "anon")).rejects.toThrow("permission denied");
});

it("no deja liberar el dinero sin la prenda inscripta", async () => {
  await expect(db.exec(`update operations set status = 'liberada', released_at = now() where id = '${MINE}'`)).rejects.toThrow("check constraint");
});
