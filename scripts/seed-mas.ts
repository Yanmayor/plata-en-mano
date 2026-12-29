/**
 * Suma más datos de ejemplo, en dólares, a los que cargó `npm run db:seed`.
 * No cambia nada de lo que ya existe.
 *
 *   npm run db:seed:mas               los agrega
 *   npm run db:seed:mas -- --deshacer los borra (solo estos)
 *
 * Personas, empresas, CUIT, teléfonos y patentes inventados.
 */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { fromRow, toRow } from "../src/lib/data/rows";
import { chargesOf } from "../src/lib/domain/credit";
import { addBusinessDays, toDay } from "../src/lib/domain/dates";
import { CLIENT_DOCUMENTS, documentKindsFor, STAGES, STATUS } from "../src/lib/domain/pipeline";
import type { ClientType, DealerRates, DocumentStatus, OperationStatus, OperationType, Role } from "../src/lib/domain/types";
import { isValidCuit, isValidPlate } from "../src/lib/domain/validation";
import { supabaseUrl } from "../src/lib/supabase/env";
import { secretKey } from "../src/lib/supabase/secret";

const db = createClient(supabaseUrl(), secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`${step}: ${error.message}`);
}
/** Siempre el mismo uuid para el mismo texto: así se pueden encontrar para deshacer. */
function uuid(id: string): string {
  const h = createHash("sha256").update(`plata-en-mano:mas:${id}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
function cuit(prefix: number, n: number): string {
  const base = `${prefix}${99_100_000 + n * 113}`;
  const sum = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((acc, w, i) => acc + w * Number(base[i]), 0);
  const digit = (11 - (sum % 11)) % 11;
  return digit === 10 ? cuit(prefix, n + 100) : base + digit;
}

const now = new Date();
const ago = (days: number, hour = 10) => {
  const date = new Date(now.getTime() - days * 86_400_000);
  if (days >= 1) date.setHours(hour, (Math.round(days) * 7) % 60, 0, 0);
  return date.toISOString();
};

/* ---------- Concesionarias y personas ---------- */

const DEALERS: [key: string, name: string, city: string, active: boolean][] = [
  ["quilmes", "Autos Quilmes Centro", "Quilmes", true],
  ["cordoba", "Usados del Cerro", "Córdoba", true],
  ["rosario", "Paraná Automotores", "Rosario", true],
  ["pilar", "Kilómetro 50 Autos", "Pilar", false],
];
const CLIENTS: [key: string, name: string, type: ClientType, prefix: number][] = [
  ["bruno", "Bruno Castelli", "particular", 20],
  ["camila", "Camila Rojas", "particular", 27],
  ["ezequiel", "Ezequiel Moyano", "monotributista", 20],
  ["florencia", "Florencia Arias", "particular", 27],
  ["gonzalo", "Gonzalo Pereyra", "particular", 20],
  ["ines", "Inés Villafañe", "monotributista", 27],
  ["joaquin", "Joaquín Roldán", "particular", 20],
  ["micaela", "Micaela Soria", "particular", 27],
  ["patricio", "Patricio Leiva", "monotributista", 20],
  ["rocio", "Rocío Maldonado", "particular", 27],
  ["ulises", "Ulises Figueroa", "particular", 20],
  ["distribuidora", "Distribuidora Tres Arroyos SA", "empresa", 30],
  ["constructora", "Constructora Los Álamos SRL", "empresa", 30],
];
const STAFF: [key: string, name: string, role: Role, dealer: string | null, active: boolean][] = [
  ["v-quilmes", "Mariano Ocampo", "concesionaria", "quilmes", true],
  ["v-cordoba", "Silvia Cabrera", "concesionaria", "cordoba", true],
  ["v-rosario", "Leandro Vega", "concesionaria", "rosario", true],
  ["v-pilar", "Noelia Funes", "concesionaria", "pilar", false],
  ["agustina", "Agustina Prieto", "asesor", null, true],
];

/* ---------- Operaciones ---------- */

interface Plan {
  type?: OperationType;
  car: [brand: string, model: string, year: number, plate: string | null];
  value: number;
  amount: number;
  requested?: number;
  term: number;
  client: string;
  dealer?: string;
  advisor?: string;
  status: OperationStatus;
  /** Días atrás en que entró cada etapa, en orden. */
  days: number[];
  paid?: number;
  docs?: "cargados" | "parcial" | "observado";
  note?: string;
  reason?: string;
}

// "@" es alguien que ya estaba en la base.
const released = (start: number): number[] => [start, start - 1, start - 2, start - 7, start - 13, start - 14];
const PLANS: Plan[] = [
  // Lucía: un crédito terminado, uno al día, uno con una cuota vencida y varios en trámite.
  { car: ["Volkswagen", "Up Move", 2017, "AB417KD"], value: 9_800, amount: 3_900, term: 6, client: "@Lucía Ferreyra", dealer: "@Automotores Norte", advisor: "@Ana Quiroga", status: "liberada", days: released(268), paid: 6 },
  { car: ["Toyota", "Yaris S", 2021, "AE731PL"], value: 18_900, amount: 7_500, term: 15, client: "@Lucía Ferreyra", dealer: "@Automotores Norte", advisor: "@Ana Quiroga", status: "liberada", days: released(142), paid: 4 },
  { type: "garantia", car: ["Honda", "Fit EX", 2018, "AC338MS"], value: 14_200, amount: 5_000, term: 10, client: "@Lucía Ferreyra", advisor: "@Tomás Herrera", status: "liberada", days: released(88), paid: 1 },
  { car: ["Jeep", "Compass Longitude", 2022, "AF274RB"], value: 32_500, amount: 13_000, term: 12, client: "@Lucía Ferreyra", dealer: "@Automotores Norte", advisor: "@Ana Quiroga", status: "documentacion", days: [9, 8, 6], docs: "observado", note: "El boleto no tiene la firma del vendedor. Subilo firmado." },
  { car: ["Peugeot", "2008 Allure", 2023, "AG092TW"], value: 24_800, amount: 9_900, term: 9, client: "@Lucía Ferreyra", dealer: "@Rivadavia Usados", advisor: "@Ana Quiroga", status: "prenda_en_inscripcion", days: [21, 20, 18, 5] },
  { type: "garantia", car: ["Volkswagen", "Vento 1.4", 2017, "AB886JN"], value: 13_500, amount: 10_600, term: 15, client: "@Lucía Ferreyra", advisor: "@Tomás Herrera", status: "rechazada", days: [57, 55], reason: "El monto pedido es alto para el valor del auto. Podés volver a pedirlo por un importe menor." },

  // Automotores Norte.
  { car: ["Toyota", "Hilux SRV", 2020, "AE118QF"], value: 38_000, amount: 15_200, term: 15, client: "constructora", dealer: "@Automotores Norte", advisor: "@Ana Quiroga", status: "liberada", days: released(198), paid: 6 },
  { car: ["Fiat", "Argo Drive", 2021, "AE905XC"], value: 13_900, amount: 5_500, term: 12, client: "camila", dealer: "@Automotores Norte", advisor: "agustina", status: "liberada", days: released(110), paid: 2 },
  { car: ["Volkswagen", "T-Cross Comfortline", 2022, "AF551HD"], value: 27_300, amount: 10_900, term: 12, client: "gonzalo", dealer: "@Automotores Norte", advisor: "@Ana Quiroga", status: "liberada", days: released(47), paid: 1 },
  { car: ["Chevrolet", "Tracker Premier", 2021, "AE640VZ"], value: 23_700, amount: 9_400, term: 10, client: "florencia", dealer: "@Automotores Norte", advisor: "@Ana Quiroga", status: "prenda_inscripta", days: [23, 22, 20, 14, 2] },
  { car: ["Ford", "Territory SEL", 2021, "AE772GK"], value: 26_500, amount: 10_600, term: 12, client: "ines", dealer: "@Automotores Norte", advisor: "@Tomás Herrera", status: "prenda_en_inscripcion", days: [16, 15, 13, 6] },
  { car: ["Renault", "Kwid Intens", 2022, "AF380LT"], value: 11_200, amount: 4_400, term: 9, client: "micaela", dealer: "@Automotores Norte", advisor: "agustina", status: "aprobada", days: [4, 2] },
  { car: ["Nissan", "Kicks Advance", 2023, "AG216BN"], value: 25_900, amount: 10_300, term: 12, client: "joaquin", dealer: "@Automotores Norte", status: "en_revision", days: [0.12], docs: "cargados" },
  { car: ["BMW", "118i Advantage", 2019, "AD690WS"], value: 29_000, amount: 22_000, term: 15, client: "@Nicolás Ibarra", dealer: "@Automotores Norte", advisor: "@Ana Quiroga", status: "rechazada", days: [31, 30], reason: "La situación crediticia actual no nos permite avanzar. Podés volver a pedirlo cuando regularices tus deudas." },

  // Las demás concesionarias.
  { car: ["Chevrolet", "Cruze LT", 2018, "AC824DR"], value: 15_600, amount: 6_200, term: 12, client: "ezequiel", dealer: "@Rivadavia Usados", advisor: "@Ana Quiroga", status: "liberada", days: released(230), paid: 7 },
  { car: ["Ford", "EcoSport Titanium", 2019, "AD347PV"], value: 16_900, amount: 6_700, term: 9, client: "rocio", dealer: "@Rivadavia Usados", advisor: "@Tomás Herrera", status: "liberada", days: released(76), paid: 2 },
  { car: ["Suzuki", "Swift GL", 2020, "AE256CM"], value: 14_800, amount: 5_900, term: 10, client: "bruno", dealer: "@Rivadavia Usados", advisor: "agustina", status: "documentacion", days: [7, 6, 5], docs: "parcial" },
  { car: ["Kia", "Rio EX", 2019, "AD915NG"], value: 15_300, amount: 6_100, term: 6, client: "ulises", dealer: "@Costa Autos", advisor: "@Tomás Herrera", status: "liberada", days: released(168), paid: 5 },
  { car: ["Hyundai", "Creta GL", 2021, "AE483SB"], value: 22_400, amount: 8_900, term: 12, client: "patricio", dealer: "@Costa Autos", advisor: "@Ana Quiroga", status: "prenda_inscripta", days: [27, 26, 24, 17, 3] },
  { car: ["Citroën", "C4 Cactus Feel", 2022, "AF067YK"], value: 19_700, amount: 7_800, term: 12, client: "@Sofía Benítez", dealer: "@Costa Autos", status: "en_revision", days: [0.4], docs: "cargados" },
  { car: ["Toyota", "Corolla Cross XEi", 2022, "AF829JP"], value: 34_600, amount: 20_700, requested: 24_000, term: 15, client: "distribuidora", dealer: "quilmes", advisor: "agustina", status: "liberada", days: released(121), paid: 3 },
  { car: ["Volkswagen", "Gol Trend", 2016, "AA562HX"], value: 8_300, amount: 3_300, term: 6, client: "camila", dealer: "quilmes", advisor: "@Tomás Herrera", status: "aprobada", days: [5, 3] },
  { car: ["Peugeot", "208 GT", 2023, "AG430FD"], value: 23_100, amount: 9_200, term: 12, client: "florencia", dealer: "quilmes", status: "en_revision", days: [0.03] },
  { car: ["Ford", "Ranger XLS", 2019, "AD078TC"], value: 28_700, amount: 11_400, term: 12, client: "constructora", dealer: "cordoba", advisor: "@Ana Quiroga", status: "liberada", days: released(62), paid: 1 },
  { car: ["Renault", "Stepway Intens", 2021, "AE594RM"], value: 15_100, amount: 6_000, term: 10, client: "@Valeria Núñez", dealer: "cordoba", advisor: "@Ana Quiroga", status: "documentacion", days: [11, 10, 8], docs: "observado", note: "La verificación policial está vencida. Subí una vigente." },
  { car: ["Fiat", "Toro Freedom", 2022, "AF713ZL"], value: 29_400, amount: 11_700, term: 15, client: "gonzalo", dealer: "rosario", advisor: "@Tomás Herrera", status: "prenda_en_inscripcion", days: [18, 17, 15, 7] },
  { car: ["Honda", "Civic EXL", 2018, "AC205VB"], value: 21_800, amount: 8_700, term: 9, client: "@Martín Acosta", dealer: "rosario", advisor: "@Ana Quiroga", status: "rechazada", days: [44, 42], reason: "No pudimos comprobar los ingresos declarados." },
  { car: ["Chevrolet", "Spin LTZ", 2020, "AE029GW"], value: 17_600, amount: 7_000, term: 12, client: "patricio", dealer: "pilar", advisor: "@Tomás Herrera", status: "liberada", days: released(205), paid: 6 },

  // Con el auto como garantía, sin concesionaria.
  { type: "garantia", car: ["Audi", "A3 Sportback", 2018, "AC647KR"], value: 25_400, amount: 10_000, term: 12, client: "ines", advisor: "@Ana Quiroga", status: "liberada", days: released(154), paid: 4 },
  { type: "garantia", car: ["Volkswagen", "Amarok Highline", 2021, "AE860DS"], value: 41_000, amount: 24_600, requested: 28_000, term: 15, client: "distribuidora", advisor: "@Ana Quiroga", status: "aprobada", days: [6, 3] },
  { type: "garantia", car: ["Ford", "Focus Titanium", 2017, "AB571XN"], value: 12_900, amount: 5_100, term: 9, client: "ulises", status: "en_revision", days: [0.2], docs: "cargados" },
  { type: "garantia", car: ["Mercedes-Benz", "Vito 111", 2020, "AE392WP"], value: 33_000, amount: 26_000, term: 15, client: "@Transportes del Litoral SRL", status: "en_revision", days: [1.3], docs: "cargados" },
];

const ids = {
  dealers: DEALERS.map(([key]) => uuid(`dealer-${key}`)),
  profiles: [...CLIENTS, ...STAFF].map(([key]) => uuid(`user-${key}`)),
  operations: PLANS.map((_, i) => uuid(`op-${i}`)),
};

async function undo() {
  // Los documentos y el historial se borran junto con su operación.
  for (const table of ["operations", "profiles", "dealers"] as const) {
    check(`Al borrar ${table}`, (await db.from(table).delete().in("id", ids[table])).error);
  }
  console.log("Listo: se borraron solo los datos agregados.");
}

async function add() {
  const [dealers, profiles, rates, settings, operations] = await Promise.all(
    ["dealers", "profiles", "dealer_rates", "settings", "operations"].map((table) => db.from(table).select("*")),
  );
  for (const result of [dealers, profiles, rates, settings, operations]) check("Al leer la base", result.error);
  if (operations.data!.some((op) => ids.operations.includes(op.id))) throw new Error("Estos datos ya estaban cargados. No se agregó nada.");

  const find = (rows: { id: string; name: string }[], name: string) => {
    const row = rows.find((r) => r.name === name);
    if (!row) throw new Error(`Falta "${name}". Corré antes npm run db:seed.`);
    return row.id;
  };
  const dealerId = (key: string) => (key.startsWith("@") ? find(dealers.data!, key.slice(1)) : uuid(`dealer-${key}`));
  const userId = (key: string) => (key.startsWith("@") ? find(profiles.data!, key.slice(1)) : uuid(`user-${key}`));
  const pricing = rates.data!.map((row) => fromRow<DealerRates>(row));
  const firstCode = Math.max(1000, ...operations.data!.map((op) => Number(op.code.slice(3)) || 0)) + 1;

  const newDealers = DEALERS.map(([key, name, city, active], i) => ({
    id: dealerId(key), name, city, active, cuit: cuit(30, 50 + i), email: `ventas.${key}@example.com`,
    phone: `+54 9 11 5550-${String(310 + i).padStart(4, "0")}`, createdAt: ago(290 - i * 20),
  }));
  const email = (name: string) => `${name.normalize("NFD").replace(/[^a-zA-Z ]/g, "").toLowerCase().trim().replace(/ +/g, ".")}@example.com`;
  const newUsers = [
    ...CLIENTS.map(([key, name, clientType, prefix], i) => ({
      id: userId(key), role: "cliente" as Role, name, email: email(name), phone: `+54 9 11 5550-${String(400 + i).padStart(4, "0")}`,
      cuit: cuit(prefix, i + 1), clientType, dealerId: null as string | null, active: true, createdAt: ago(280 - i * 9),
    })),
    ...STAFF.map(([key, name, role, dealer, active], i) => ({
      id: userId(key), role, name, email: email(name), phone: `+54 9 11 5550-${String(450 + i).padStart(4, "0")}`,
      cuit: null, clientType: null, dealerId: dealer && dealerId(dealer), active, createdAt: ago(285 - i * 20),
    })),
  ];
  const people = [...profiles.data!.map((row) => ({ id: row.id, clientType: row.client_type, dealerId: row.dealer_id })), ...newUsers];

  const rows = { operations: [] as object[], documents: [] as object[], events: [] as object[] };
  // De la más vieja a la más nueva, para que los códigos queden en orden.
  const order = PLANS.map((_, i) => i).sort((a, b) => PLANS[b].days[0] - PLANS[a].days[0]);
  order.forEach((planIndex, n) => {
    const plan = PLANS[planIndex];
    const [brand, model, year, plate] = plan.car;
    if (plate && !isValidPlate(plate)) throw new Error(`Patente mal escrita: ${plate}`);
    const id = ids.operations[planIndex];
    const type = plan.type ?? "compra";
    const at = plan.days.map((days, i) => ago(days, 9 + ((n + i) % 8)));
    const stage = plan.status === "rechazada" ? 0 : STAGES.indexOf(plan.status);
    const client = people.find((p) => p.id === userId(plan.client))!;
    const dealer = plan.dealer ? dealerId(plan.dealer) : null;
    const createdBy = (dealer && people.find((p) => p.dealerId === dealer)?.id) || client.id;
    const table = dealer && createdBy !== client.id ? pricing.find((r) => r.dealerId === dealer)?.pricing.USD : undefined;
    const last = at[at.length - 1];
    const isReleased = plan.status === "liberada";

    rows.operations.push({
      id, code: `PM-${firstCode + n}`, type, currency: "USD", vehicleValue: plan.value,
      requestedAmount: plan.requested ?? plan.amount, amount: plan.amount, term: plan.term,
      ...(table ? chargesOf(table, plan.amount, plan.term) : { monthlyRate: Number(settings.data![0].rate_usd), openingFee: 0, installmentFee: 0, rounding: 0, minPayment: 0 }),
      clientType: client.clientType, vehicle: { brand, model, year, plate },
      clientId: client.id, dealerId: dealer, advisorId: plan.advisor ? userId(plan.advisor) : null,
      status: plan.status, rejectionReason: plan.reason ?? null,
      bureauCheckedAt: stage >= 1 || plan.reason ? at[0] : null,
      registryNumber: stage >= 4 ? `RP-${52_100 + n * 137}` : null,
      payoutDate: stage < 1 ? null : isReleased ? toDay(new Date(last)) : toDay(addBusinessDays(now, (6 - stage) * 2 + (n % 3))),
      approvedAt: stage >= 1 ? at[1] : null, releasedAt: isReleased ? last : null,
      paidInstallments: plan.paid ?? 0, createdBy, createdAt: at[0], updatedAt: last,
    });

    at.forEach((createdAt, i) => {
      const status = i === 0 ? "en_revision" : plan.status === "rechazada" ? "rechazada" : STAGES[i];
      rows.events.push({
        id: uuid(`event-${planIndex}-${i}`), operationId: id, message: i === 0 ? "Solicitud recibida" : STATUS[status].label,
        status, internal: false, actorId: i === 0 ? createdBy : userId(plan.advisor!), createdAt,
      });
    });

    const kinds = documentKindsFor(type);
    const wrong = plan.note?.includes("verificación") ? "verificacion" : "factura";
    kinds.forEach((kind, i) => {
      const early = CLIENT_DOCUMENTS.includes(kind);
      let status: DocumentStatus = "pendiente";
      if (stage >= 3 || (early && (stage >= 1 || plan.reason))) status = "verificado";
      else if (plan.docs === "observado") status = kind === wrong ? "observado" : i < 6 ? "cargado" : "pendiente";
      else if (plan.docs === "parcial") status = i === 3 ? "cargado" : "pendiente";
      else if (early && plan.docs === "cargados") status = "cargado";
      const loaded = status !== "pendiente";
      rows.documents.push({
        id: uuid(`doc-${planIndex}-${kind}`), operationId: id, kind, status,
        fileName: loaded ? `${kind}-${brand.toLowerCase()}.pdf` : null, fileSize: loaded ? 184_000 + ((n * 7 + i * 13) % 50) * 21_000 : null,
        fileUrl: null, note: status === "observado" ? plan.note : null, updatedAt: loaded ? at[0] : null,
      });
    });
  });
  for (const user of [...newDealers, ...newUsers]) {
    if (user.cuit && !isValidCuit(user.cuit)) throw new Error(`CUIT mal armado: ${user.name}`);
  }

  try {
    const save = async (table: string, list: object[]) => check(`Al cargar ${table}`, (await db.from(table).insert(list.map(toRow))).error);
    await save("dealers", newDealers);
    await save("profiles", newUsers);
    await save("operations", rows.operations);
    await save("documents", rows.documents);
    await save("events", rows.events);
  } catch (error) {
    await undo();
    throw error;
  }
  console.log(`Listo: ${newDealers.length} concesionarias, ${newUsers.length} usuarios y ${rows.operations.length} operaciones nuevas.`);
}

(process.argv.includes("--deshacer") ? undo() : add()).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
