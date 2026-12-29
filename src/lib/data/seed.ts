import { addBusinessDays, toDay } from "../domain/dates";
import { CLIENT_DOCUMENTS, documentKindsFor, STAGES, STATUS } from "../domain/pipeline";
import type {
  BureauReport,
  ClientType,
  Currency,
  Dealer,
  Operation,
  OperationDocument,
  OperationEvent,
  OperationStatus,
  Settings,
  User,
  Vehicle,
} from "../domain/types";
import { SETTINGS_ID } from "./source";

/* Personas, empresas, CUIT, teléfonos y patentes de ejemplo. Ninguno es real. */

function cuit(prefix: string, body: string): string {
  const base = prefix + body;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(base[i]), 0);
  return base + ((11 - (sum % 11)) % 11);
}

const CUITS = {
  lucia: cuit("27", "99000112"),
  martin: cuit("20", "99000234"),
  sofia: cuit("27", "99000347"),
  diego: cuit("20", "99000451"),
  valeria: cuit("27", "99000562"),
  transporte: cuit("30", "99000674"),
  nicolas: cuit("20", "99000785"),
  carla: cuit("27", "99000892"),
  norte: cuit("30", "99000914"),
  rivadavia: cuit("30", "99001025"),
  costa: cuit("30", "99001138"),
};

export const bureauSeed: Record<string, BureauReport> = {
  [CUITS.lucia]: {
    cuit: CUITS.lucia,
    worstSituation: 1,
    debts: [
      { entity: "Banco Ejemplo Uno", situation: 1, amount: 1_240_000, daysLate: 0 },
      { entity: "Tarjeta Ejemplo", situation: 1, amount: 486_000, daysLate: 0 },
    ],
    history: Array(12).fill(1),
  },
  [CUITS.martin]: { cuit: CUITS.martin, worstSituation: 0, debts: [], history: Array(12).fill(0) },
  [CUITS.nicolas]: {
    cuit: CUITS.nicolas,
    worstSituation: 4,
    debts: [
      { entity: "Banco Ejemplo Dos", situation: 4, amount: 3_870_000, daysLate: 214 },
      { entity: "Financiera Ejemplo", situation: 3, amount: 920_000, daysLate: 118 },
    ],
    history: [1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4],
  },
  [CUITS.carla]: {
    cuit: CUITS.carla,
    worstSituation: 2,
    debts: [{ entity: "Tarjeta Ejemplo", situation: 2, amount: 610_000, daysLate: 47 }],
    history: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2],
  },
};

export function createSeed(now: Date) {
  const ago = (days: number, hour = 10) => {
    const date = new Date(now);
    date.setDate(date.getDate() - days);
    if (days > 0) date.setHours(hour, (days * 7) % 60, 0, 0);
    return date.toISOString();
  };
  const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

  const person = (
    id: string,
    role: User["role"],
    name: string,
    n: number,
    extra: Partial<User> = {},
  ): User => ({
    id,
    role,
    name,
    email: `${name
      .normalize("NFD")
      .replace(/[^a-zA-Z ]/g, "")
      .toLowerCase()
      .trim()
      .replace(/ +/g, ".")}@example.com`,
    phone: `+54 9 11 5550-${String(100 + n).padStart(4, "0")}`,
    cuit: null,
    clientType: null,
    dealerId: null,
    active: true,
    createdAt: ago(200 - n * 3),
    ...extra,
  });
  const client = (id: string, name: string, n: number, id11: string, type: ClientType) =>
    person(id, "cliente", name, n, { cuit: id11, clientType: type });

  const users: User[] = [
    client("u-lucia", "Lucía Ferreyra", 1, CUITS.lucia, "particular"),
    client("u-martin", "Martín Acosta", 2, CUITS.martin, "monotributista"),
    client("u-sofia", "Sofía Benítez", 3, CUITS.sofia, "particular"),
    client("u-diego", "Diego Paz", 4, CUITS.diego, "particular"),
    client("u-valeria", "Valeria Núñez", 5, CUITS.valeria, "monotributista"),
    client("u-transporte", "Transportes del Litoral SRL", 6, CUITS.transporte, "empresa"),
    client("u-nicolas", "Nicolás Ibarra", 7, CUITS.nicolas, "particular"),
    client("u-carla", "Carla Domínguez", 8, CUITS.carla, "particular"),
    person("u-norte", "concesionaria", "Gabriel Sosa", 20, { dealerId: "d-norte" }),
    person("u-rivadavia", "concesionaria", "Paula Medina", 21, { dealerId: "d-rivadavia" }),
    person("u-costa", "concesionaria", "Hernán Luna", 22, { dealerId: "d-costa" }),
    person("u-ana", "asesor", "Ana Quiroga", 30),
    person("u-tomas", "asesor", "Tomás Herrera", 31),
    person("u-admin", "admin", "Julieta Rossi", 40),
  ];

  const dealer = (id: string, name: string, id11: string, city: string, n: number): Dealer => ({
    id,
    name,
    cuit: id11,
    city,
    email: `ventas.${id.slice(2)}@example.com`,
    phone: `+54 9 11 5550-${String(200 + n).padStart(4, "0")}`,
    active: true,
    createdAt: ago(190 - n * 10),
  });
  const dealers = [
    dealer("d-norte", "Automotores Norte", CUITS.norte, "San Isidro", 1),
    dealer("d-rivadavia", "Rivadavia Usados", CUITS.rivadavia, "Morón", 2),
    dealer("d-costa", "Costa Autos", CUITS.costa, "Mar del Plata", 3),
  ];

  const settings: Settings = {
    id: SETTINGS_ID,
    autoLtv: 40,
    maxLtv: 80,
    rates: { ARS: 7.5, USD: 3.5 },
    terms: [3, 6, 9, 10, 12, 15, 16, 18, 24],
    currencies: ["ARS", "USD"],
    companyPhone: "+54 9 11 2474-7938",
    companyEmail: "contacto@example.com",
  };

  const operations: Operation[] = [];
  const documents: OperationDocument[] = [];
  const events: OperationEvent[] = [];

  interface Plan {
    type: Operation["type"];
    currency: Currency;
    value: number;
    amount: number;
    requested?: number;
    term: number;
    client: string;
    dealer?: string;
    advisor?: string;
    vehicle: [string, string, number, string | null];
    status: OperationStatus;
    /** Días atrás (o minutos, si `fresh`) en que entró cada etapa, en orden. */
    days: number[];
    fresh?: boolean;
    paid?: number;
    docs?: "cargados" | "parcial" | "observado";
    reason?: string;
  }

  const plans: Plan[] = [
    { type: "compra", currency: "USD", value: 14_500, amount: 5_800, term: 12, client: "u-sofia", dealer: "d-norte", advisor: "u-ana", vehicle: ["Toyota", "Etios XLS", 2019, "AD418KM"], status: "liberada", days: [172, 171, 170, 166, 160, 159], paid: 5 },
    { type: "garantia", currency: "ARS", value: 24_000_000, amount: 8_500_000, term: 9, client: "u-diego", advisor: "u-tomas", vehicle: ["Ford", "Ranger XLT", 2018, "AC752LP"], status: "liberada", days: [146, 145, 143, 139, 133, 132], paid: 3 },
    { type: "compra", currency: "ARS", value: 19_800_000, amount: 7_900_000, term: 12, client: "u-valeria", dealer: "d-rivadavia", advisor: "u-ana", vehicle: ["Volkswagen", "Gol Trend", 2020, "AE203RS"], status: "liberada", days: [118, 117, 116, 111, 105, 104], paid: 3 },
    { type: "compra", currency: "USD", value: 31_000, amount: 18_600, requested: 21_000, term: 15, client: "u-transporte", dealer: "d-norte", advisor: "u-tomas", vehicle: ["Mercedes-Benz", "Sprinter 415", 2021, "AF640BC"], status: "liberada", days: [92, 90, 88, 83, 76, 75], paid: 2 },
    { type: "garantia", currency: "USD", value: 18_200, amount: 7_000, term: 10, client: "u-carla", advisor: "u-ana", vehicle: ["Peugeot", "3008 Allure", 2018, "AC981TD"], status: "liberada", days: [64, 63, 62, 58, 52, 51], paid: 1 },
    { type: "compra", currency: "ARS", value: 27_500_000, amount: 11_000_000, term: 12, client: "u-lucia", dealer: "d-costa", advisor: "u-ana", vehicle: ["Chevrolet", "Onix LTZ", 2022, "AF118HN"], status: "liberada", days: [48, 47, 46, 42, 36, 35], paid: 1 },
    { type: "compra", currency: "ARS", value: 22_000_000, amount: 8_800_000, term: 9, client: "u-nicolas", dealer: "d-rivadavia", advisor: "u-tomas", vehicle: ["Fiat", "Cronos Drive", 2021, "AE877JQ"], status: "rechazada", days: [39, 38], reason: "La situación crediticia actual no nos permite avanzar. Podés volver a pedirlo cuando regularices tus deudas." },
    { type: "compra", currency: "USD", value: 23_400, amount: 9_300, term: 12, client: "u-diego", dealer: "d-norte", advisor: "u-ana", vehicle: ["Honda", "HR-V EXL", 2020, "AE562GT"], status: "prenda_inscripta", days: [19, 18, 17, 12, 1] },
    { type: "compra", currency: "ARS", value: 31_200_000, amount: 12_400_000, term: 15, client: "u-valeria", dealer: "d-norte", advisor: "u-tomas", vehicle: ["Renault", "Duster Iconic", 2022, "AF905DV"], status: "prenda_en_inscripcion", days: [13, 12, 11, 4] },
    { type: "compra", currency: "USD", value: 16_800, amount: 6_700, term: 9, client: "u-martin", dealer: "d-norte", advisor: "u-ana", vehicle: ["Nissan", "Versa Advance", 2021, "AE339MW"], status: "documentacion", days: [8, 7, 6], docs: "observado" },
    { type: "garantia", currency: "ARS", value: 35_000_000, amount: 14_000_000, term: 12, client: "u-lucia", advisor: "u-ana", vehicle: ["Jeep", "Renegade Sport", 2020, "AE714FX"], status: "documentacion", days: [6, 5, 4], docs: "parcial" },
    { type: "compra", currency: "ARS", value: 18_600_000, amount: 7_400_000, term: 10, client: "u-sofia", dealer: "d-rivadavia", advisor: "u-tomas", vehicle: ["Citroën", "C3 Feel", 2021, "AE460ZB"], status: "aprobada", days: [3, 1] },
    { type: "compra", currency: "USD", value: 20_500, amount: 12_300, term: 12, client: "u-carla", dealer: "d-norte", advisor: "u-ana", vehicle: ["Toyota", "Corolla XEi", 2019, "AD826QY"], status: "en_revision", days: [1] },
    { type: "compra", currency: "ARS", value: 26_900_000, amount: 10_700_000, term: 12, client: "u-martin", dealer: "d-costa", vehicle: ["Volkswagen", "Polo Track", 2023, "AG157NE"], status: "en_revision", days: [94], fresh: true, docs: "cargados" },
    { type: "garantia", currency: "USD", value: 27_000, amount: 14_800, term: 15, client: "u-transporte", vehicle: ["Iveco", "Daily 35", 2019, "AD503SU"], status: "en_revision", days: [41], fresh: true, docs: "cargados" },
    { type: "compra", currency: "ARS", value: 21_300_000, amount: 8_500_000, term: 9, client: "u-valeria", dealer: "d-norte", vehicle: ["Peugeot", "208 Active", 2026, null], status: "en_revision", days: [12], fresh: true },
  ];

  plans.forEach((plan, index) => {
    const id = `op-${1001 + index}`;
    const at = plan.days.map((d) => (plan.fresh ? minutesAgo(d) : ago(d, 9 + (index % 8))));
    const stage = plan.status === "rechazada" ? 1 : STAGES.indexOf(plan.status);
    const dealerUser = users.find((u) => u.dealerId === plan.dealer && plan.dealer);
    const createdBy = dealerUser && index % 2 ? dealerUser.id : plan.client;
    const approved = stage >= 1 && plan.status !== "rechazada";
    const released = plan.status === "liberada";
    const last = at[at.length - 1];

    operations.push({
      id,
      code: `PM-${1001 + index}`,
      type: plan.type,
      currency: plan.currency,
      vehicleValue: plan.value,
      requestedAmount: plan.requested ?? plan.amount,
      amount: plan.amount,
      term: plan.term,
      monthlyRate: settings.rates[plan.currency],
      openingFee: 0,
      installmentFee: 0,
      minPayment: 0,
      rounding: 0,
      clientType: users.find((u) => u.id === plan.client)!.clientType!,
      vehicle: {
        brand: plan.vehicle[0],
        model: plan.vehicle[1],
        year: plan.vehicle[2],
        plate: plan.vehicle[3],
      } satisfies Vehicle,
      clientId: plan.client,
      dealerId: plan.dealer ?? null,
      advisorId: plan.advisor ?? null,
      status: plan.status,
      rejectionReason: plan.reason ?? null,
      bureauCheckedAt: stage >= 1 ? at[0] : null,
      registryNumber: stage >= 4 ? `RP-${48210 + index * 137}` : null,
      payoutDate: approved
        ? released
          ? toDay(new Date(last))
          : toDay(addBusinessDays(now, Math.max(6 - stage, 1) * 2))
        : null,
      approvedAt: approved ? at[1] : null,
      releasedAt: released ? last : null,
      paidInstallments: plan.paid ?? 0,
      createdBy,
      createdAt: at[0],
      updatedAt: last,
    });

    const log = (
      message: string,
      createdAt: string,
      actorId: string,
      status: OperationStatus | null,
      internal = false,
    ) =>
      events.push({
        id: `ev-${events.length + 1}`,
        operationId: id,
        message,
        status,
        internal,
        actorId,
        createdAt,
      });
    log("Solicitud recibida", at[0], createdBy, "en_revision");
    at.slice(1).forEach((date, i) => {
      const status = plan.status === "rechazada" ? "rechazada" : STAGES[i + 1];
      log(STATUS[status].label, date, plan.advisor!, status);
    });

    documentKindsFor(plan.type).forEach((kind, i) => {
      const early = CLIENT_DOCUMENTS.includes(kind);
      let status: OperationDocument["status"] = "pendiente";
      if (stage >= 3) status = "verificado";
      else if (plan.docs === "observado") status = early ? "verificado" : i === 3 ? "observado" : i < 6 ? "cargado" : "pendiente";
      else if (plan.docs === "parcial") status = early ? "verificado" : i === 3 ? "cargado" : "pendiente";
      else if (stage >= 1 && early) status = "verificado";
      else if (early && (plan.docs === "cargados" || plan.advisor)) status = "cargado";
      const loaded = status !== "pendiente";
      documents.push({
        id: `${id}-${kind}`,
        operationId: id,
        kind,
        status,
        fileName: loaded ? `${kind}-${plan.vehicle[0].toLowerCase()}.pdf` : null,
        fileSize: loaded ? 184_000 + ((index * 7 + i * 13) % 50) * 21_000 : null,
        fileUrl: null,
        note: status === "observado" ? "La foto está borrosa y no se lee el total. Volvé a subirla." : null,
        updatedAt: loaded ? at[0] : null,
      });
    });
  });

  return { users, dealers, settings, operations, documents, events };
}
