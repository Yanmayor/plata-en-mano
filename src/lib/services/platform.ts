import type { DataSource, Upload } from "../data/source";
import { SETTINGS_ID } from "../data/source";
import { referenceValue } from "../data/vehicle-lookup";
import { professionMessage } from "../domain/profession";
import { sameName } from "../domain/request-check";
import { chargesOf, quote, repriced, tableFor } from "../domain/credit";
import { argentinaDay } from "../domain/dates";
import { acceptsChanges, CANCELLED_BY, CHANGE_REQUESTED, isCancelled, isAvailable, isPending, sentByDealer, takenBy, type RequestEdit } from "../domain/dealer-request";
import { DOCUMENTS, documentKindsFor, isOpen, previousStage, STATUS } from "../domain/pipeline";
import type {
  ClientType,
  Currency,
  Dealer,
  DealerRates,
  DocumentKind,
  Operation,
  OperationStatus,
  OperationType,
  RateTable,
  Role,
  Settings,
  User,
  Vehicle,
} from "../domain/types";
import { flagMessage, isValuePending, VALUE_PENDING, VALUE_SETTLED, valueFlagOf } from "../domain/value-check";
import {
  isValidCuit,
  isValidDni,
  isValidIdentity,
  samePerson,
  storedIdentity,
  isValidEmail,
  isValidPhone,
  isValidPlate,
  normalizeCuit,
  normalizePlate,
} from "../domain/validation";
import { money, plate as showPlate } from "../format";
import { CLIENT_TYPES } from "../roles";

/** Error de una regla de negocio. El mensaje se muestra tal cual en pantalla. */
export class RuleError extends Error {}

function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RuleError(message);
}

export const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const MIN_PASSWORD = 8;

export function checkFile(file: Pick<Upload, "type" | "size">) {
  ensure(FILE_TYPES.includes(file.type), "Subí un PDF, JPG o PNG.");
  ensure(file.size <= MAX_FILE_SIZE, "El archivo supera los 10 MB.");
}

export function checkPassword(password: string | undefined): asserts password is string {
  ensure(password && password.length >= MIN_PASSWORD, `La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres.`);
}

export interface NewOperation {
  type: OperationType;
  currency: Currency;
  vehicleValue: number | null;
  amount: number | null;
  term: number | null;
  clientType: ClientType;
  vehicle: Vehicle;
  dealerId: string | null;
  /** `cuit` también puede ser un DNI. */
  client: { name: string; cuit: string; email: string; phone: string; profession?: string };
  files?: Partial<Record<DocumentKind, Upload>>;
}

export type UserInput = Pick<User, "role" | "name" | "email" | "phone" | "dealerId"> & {
  cuit: string | null;
  clientType: ClientType | null;
  /** Obligatoria al crear. Al editar, solo si se quiere cambiar. */
  password?: string;
};
const validRate = (rate: number) => Number.isFinite(rate) && rate >= 0 && rate <= 50;

function checkTable(table: RateTable): RateTable {
  const { ranges, openingFee, installmentFee, rounding } = table;
  ensure(ranges.length > 0 && ranges.length <= 20, "Cargá entre 1 y 20 rangos.");
  ranges.forEach(({ upTo, rate }, i) => {
    ensure(validRate(rate), "Las tasas tienen que estar entre 0% y 50% mensual.");
    if (i === ranges.length - 1) return ensure(upTo === null, "El último rango va sin límite.");
    ensure(upTo !== null && Number.isInteger(upTo) && upTo > 0, "Completá hasta qué monto llega cada rango.");
    ensure(i === 0 || upTo > ranges[i - 1].upTo!, "Cada rango tiene que llegar a un monto mayor que el anterior.");
  });
  for (const value of [openingFee, installmentFee, rounding]) {
    ensure(Number.isFinite(value) && value >= 0, "Los gastos y el redondeo no pueden ser negativos.");
  }
  return { ranges: ranges.map(({ upTo, rate }) => ({ upTo, rate })), openingFee, installmentFee, rounding };
}

export type DealerInput = Pick<Dealer, "name" | "cuit" | "city" | "email" | "phone">;

/** Casos de uso. Cada uno valida rol, pertenencia y etapa antes de escribir. */
export function createPlatform(ds: DataSource, clock: () => Date = () => new Date()) {
  const iso = () => clock().toISOString();

  async function actorOf(id: string, ...roles: Role[]): Promise<User> {
    const actor = await ds.users.get(id);
    ensure(actor?.active, "Tu usuario no está activo.");
    ensure(roles.includes(actor.role), "Tu rol no permite hacer esto.");
    return actor;
  }

  async function operationOf(id: string): Promise<Operation> {
    const op = await ds.operations.get(id);
    ensure(op, "La operación ya no existe.");
    return op;
  }

  /** Mientras alguien la tiene tomada, nadie más del equipo la toca. */
  async function ensureNotTaken(op: Operation, actor: User) {
    const holder = takenBy(op);
    if (!holder || holder === actor.id) return;
    throw new RuleError(`La tiene tomada ${(await ds.users.get(holder))?.name ?? "otra persona"}.`);
  }

  /** Asesor o admin activo que tiene tomada la operación. */
  async function assigned(actorId: string, operationId: string) {
    const [actor, op] = await Promise.all([actorOf(actorId, "asesor", "admin"), operationOf(operationId)]);
    await ensureNotTaken(op, actor);
    ensure(op.advisorId === actor.id, "Primero tomá la operación para poder gestionarla.");
    return { actor, op };
  }

  async function settingsOf(): Promise<Settings> {
    const settings = await ds.settings.get(SETTINGS_ID);
    ensure(settings, "Faltan los parámetros del negocio.");
    return settings;
  }

  const log = (
    operationId: string,
    actorId: string,
    message: string,
    options: { status?: OperationStatus; internal?: boolean } = {},
  ) =>
    ds.events.create({
      operationId,
      actorId,
      message,
      status: options.status ?? null,
      internal: options.internal ?? false,
      createdAt: iso(),
    });

  async function moveTo(op: Operation, actor: User, status: OperationStatus, patch: Partial<Operation> = {}) {
    await ds.operations.update(op.id, { ...patch, status, updatedAt: iso() });
    await log(op.id, actor.id, STATUS[status].label, { status });
  }

  function checkVehicle(vehicle: Vehicle, plateRequired: boolean): Vehicle {
    ensure(vehicle.brand.trim() && vehicle.model.trim(), "Completá la marca y el modelo del auto.");
    const maxYear = clock().getFullYear() + 1;
    ensure(
      Number.isInteger(vehicle.year) && vehicle.year >= 1990 && vehicle.year <= maxYear,
      `El año tiene que estar entre 1990 y ${maxYear}.`,
    );
    const plate = vehicle.plate ? normalizePlate(vehicle.plate) : null;
    ensure(plate || !plateRequired, "Ingresá la patente del auto.");
    ensure(!plate || isValidPlate(plate), "La patente no es válida. Ejemplos: AB123CD o ABC123.");
    return { brand: vehicle.brand.trim(), model: vehicle.model.trim(), year: vehicle.year, plate };
  }

  function checkContact(input: { name: string; email: string; phone: string }) {
    ensure(input.name.trim().length >= 3, "Ingresá el nombre completo.");
    ensure(isValidEmail(input.email), "El email no es válido.");
    ensure(isValidPhone(input.phone), "El teléfono no es válido.");
    return { name: input.name.trim(), email: input.email.trim().toLowerCase(), phone: input.phone.trim() };
  }

  async function checkUnique(input: { email: string; cuit: string | null }, exceptId?: string) {
    const others = (await ds.users.list()).filter((u) => u.id !== exceptId);
    ensure(!others.some((u) => u.email === input.email), "Ya hay un usuario con ese email.");
    ensure(!input.cuit || !others.some((u) => u.cuit === input.cuit), "Ya hay un usuario con ese CUIT.");
  }

  function checkAmounts(input: Parameters<typeof quote>[0], settings: Settings) {
    const result = quote(input, settings);
    ensure(result.status !== "incompleta", "Completá el valor del auto, el monto y el plazo.");
    ensure(result.status !== "excede", `Financiamos hasta el ${settings.maxLtv}% del valor del auto.`);
    return result;
  }

  /** Qué cambió y cómo estaba antes, para que el historial conserve el original. */
  function changesOf(op: Operation, next: Pick<Operation, "vehicle" | "vehicleValue" | "amount" | "term" | "clientType">): string[] {
    const car = ({ brand, model, year }: Vehicle) => `${brand} ${model} ${year}`;
    const cash = (value: number) => money(value, op.currency);
    const pairs: [string, string, string][] = [
      ["auto", car(op.vehicle), car(next.vehicle)],
      ["patente", showPlate(op.vehicle.plate), showPlate(next.vehicle.plate)],
      ["valor del auto", cash(op.vehicleValue), cash(next.vehicleValue)],
      ["monto", cash(op.amount), cash(next.amount)],
      ["plazo", `${op.term} cuotas`, `${next.term} cuotas`],
      ["tipo de cliente", CLIENT_TYPES[op.clientType], CLIENT_TYPES[next.clientType]],
    ];
    return pairs.filter(([, before, after]) => before !== after).map(([label, before, after]) => `${label} de ${before} a ${after}`);
  }

  /**
   * Si la concesionaria puso un valor distinto al de referencia, queda a confirmar. La
   * comparación va en un movimiento interno. Si volvió a la referencia, se levanta.
   */
  async function checkValue(op: Operation, actor: User) {
    if (op.currency !== "USD") return;
    const reference = await referenceValue(op.vehicle);
    if (reference !== null && reference !== op.vehicleValue) {
      await log(op.id, actor.id, flagMessage(reference, op.vehicleValue, op.currency), { internal: true });
      await log(op.id, actor.id, VALUE_PENDING);
    } else if (isValuePending(await ds.events.list(), op)) {
      await log(op.id, actor.id, `${VALUE_SETTLED}: ${money(op.vehicleValue, op.currency)}`);
    }
  }

  async function removeOperation(id: string) {
    const documents = (await ds.documents.list()).filter((d) => d.operationId === id);
    const events = (await ds.events.list()).filter((e) => e.operationId === id);
    await Promise.all([
      ...documents.map(async (doc) => {
        if (doc.fileUrl) await ds.files.remove(doc.fileUrl);
        await ds.documents.remove(doc.id);
      }),
      ...events.map((event) => ds.events.remove(event.id)),
    ]);
    await ds.operations.remove(id);
  }

  async function documentOf(actorId: string, documentId: string) {
    const actor = await actorOf(actorId, "cliente", "asesor", "admin");
    const doc = await ds.documents.get(documentId);
    ensure(doc, "El documento ya no existe.");
    const op = await operationOf(doc.operationId);
    ensure(
      actor.role === "cliente" ? op.clientId === actor.id : op.advisorId === actor.id,
      "No tenés acceso a esta operación.",
    );
    ensure(
      ["en_revision", "aprobada", "documentacion"].includes(op.status),
      "La documentación ya está cerrada en esta etapa.",
    );
    return { actor, doc, op };
  }

  /*
   * Repetir una acción que ya está hecha no cambia nada ni suma un renglón al
   * historial: por eso varias terminan antes cuando no hay diferencias.
   */
  const platform = {
    /* ---------- Solicitudes ---------- */

    async createOperation(actorId: string, input: NewOperation): Promise<Operation> {
      const [actor, settings] = await Promise.all([actorOf(actorId, "cliente", "concesionaria"), settingsOf()]);
      const isDealer = actor.role === "concesionaria";
      ensure(!isDealer || input.type === "compra", "La concesionaria solo puede financiar compras.");
      ensure(settings.currencies.includes(input.currency), "Esa moneda no está disponible.");
      ensure(input.term && settings.terms.includes(input.term), "Elegí un plazo disponible.");
      checkAmounts(input, settings);
      const vehicle = checkVehicle(input.vehicle, input.type === "garantia");
      const contact = checkContact(input.client);
      ensure(isValidIdentity(input.client.cuit), "El documento no es válido. Revisá los números del DNI, CUIT o CUIL.");
      const cuit = storedIdentity(input.client.cuit);
      const profession = input.client.profession?.trim() ?? "";
      ensure(profession.length <= 80, "La profesión puede tener hasta 80 letras.");
      const files = Object.entries(input.files ?? {}) as [DocumentKind, Upload][];
      files.forEach(([, file]) => checkFile(file));

      const dealerId = isDealer ? actor.dealerId : input.type === "compra" ? input.dealerId : null;
      if (dealerId) {
        const dealer = await ds.dealers.get(dealerId);
        ensure(dealer?.active, "Esa concesionaria no está activa.");
      }

      const rates = isDealer ? (await ds.dealerRates.list()).find((r) => r.dealerId === actor.dealerId) : undefined;
      const table = rates?.pricing[input.currency];
      const charges = table
        ? chargesOf(table, input.amount!, input.term!)
        : { monthlyRate: settings.rates[input.currency], openingFee: 0, installmentFee: 0, rounding: 0, minPayment: 0 };

      let clientId = actor.id;
      if (isDealer) {
        const existing = (await ds.users.list()).find((u) => u.cuit && samePerson(u.cuit, cuit));
        if (existing) {
          // El CUIT trae el nombre y ya se comparó en la pantalla. Con un DNI no hay con qué: se controla acá.
          const byDni = existing.cuit !== cuit || isValidDni(input.client.cuit);
          ensure(!byDni || sameName(contact.name, existing.name), "Ese DNI ya está cargado con otro nombre. Revisalo o poné el CUIT.");
          ensure(existing.role === "cliente" && existing.active, "Ese CUIT no puede pedir un crédito. Contactá a un asesor.");
          clientId = existing.id;
        } else {
          await checkUnique({ email: contact.email, cuit });
          const created = await ds.users.create({
            ...contact,
            role: "cliente",
            cuit,
            clientType: input.clientType,
            dealerId: null,
            active: true,
            createdAt: iso(),
          });
          clientId = created.id;
        }
      } else {
        // El email no se cambia desde acá: es con el que entra a la plataforma.
        const mine = { ...contact, email: actor.email, cuit };
        await checkUnique(mine, actor.id);
        await ds.users.update(actor.id, { ...mine, clientType: input.clientType });
      }

      const [operations, ...confirmed] = await Promise.all([
        ds.operations.list(),
        ...files.map(async ([kind, file]) => [kind, await ds.files.confirm(file)] as const),
      ]);
      const stored = new Map(confirmed);
      const codes = operations.map((op) => Number(op.code.slice(3)));
      const op = await ds.operations.create({
        code: `PM-${Math.max(1000, ...codes) + 1}`,
        type: input.type,
        currency: input.currency,
        vehicleValue: input.vehicleValue!,
        requestedAmount: input.amount!,
        amount: input.amount!,
        term: input.term,
        ...charges,
        clientType: input.clientType,
        vehicle,
        clientId,
        dealerId,
        advisorId: null,
        status: "en_revision",
        rejectionReason: null,
        bureauCheckedAt: null,
        registryNumber: null,
        payoutDate: null,
        approvedAt: null,
        releasedAt: null,
        paidInstallments: 0,
        createdBy: actor.id,
        createdAt: iso(),
        updatedAt: iso(),
      });
      await Promise.all([
        log(op.id, actor.id, "Solicitud recibida", { status: "en_revision" }),
        ...(profession ? [log(op.id, actor.id, professionMessage(profession))] : []),
        ...documentKindsFor(op.type).map((kind) => {
          const file = stored.get(kind);
          return ds.documents.create({
            operationId: op.id,
            kind,
            status: file ? "cargado" : "pendiente",
            fileName: file?.name ?? null,
            fileSize: file?.size ?? null,
            fileUrl: file?.path ?? null,
            note: null,
            updatedAt: file ? iso() : null,
          });
        }),
      ]);
      if (isDealer) await checkValue(op, actor);
      return op;
    },

    async updateVehicle(actorId: string, id: string, input: { vehicle: Vehicle; vehicleValue: number }) {
      const actor = await actorOf(actorId, "concesionaria", "asesor", "admin");
      const op = await operationOf(id);
      const staff = actor.role !== "concesionaria";
      ensure(
        staff ? op.advisorId === actor.id : op.dealerId === actor.dealerId,
        "No tenés acceso a esta operación.",
      );
      ensure(
        staff || !sentByDealer(op) || isPending(op),
        "Ya la está trabajando un asesor. Pedí el cambio desde la operación.",
      );
      ensure(acceptsChanges(op), "La prenda ya está en trámite: el auto no se puede cambiar.");
      ensure(input.vehicleValue === op.vehicleValue || op.status === "en_revision", "El valor del auto solo se cambia durante la revisión.");
      const vehicle = checkVehicle(input.vehicle, op.type === "garantia");
      const changed =
        input.vehicleValue !== op.vehicleValue ||
        (Object.keys(vehicle) as (keyof Vehicle)[]).some((key) => vehicle[key] !== op.vehicle[key]);
      if (!changed) return;
      checkAmounts({ ...op, vehicleValue: input.vehicleValue }, await settingsOf());
      await ds.operations.update(id, { vehicle, vehicleValue: input.vehicleValue, updatedAt: iso() });
      await log(id, actor.id, "Datos del auto actualizados");
      if (actor.role === "concesionaria" && op.status === "en_revision") await checkValue({ ...op, vehicle, vehicleValue: input.vehicleValue }, actor);
    },

    /**
     * La concesionaria corrige un pedido suyo. Si nadie lo tomó, se cambia y se vuelve a evaluar.
     * Si ya está en proceso, el pedido queda como estaba y el cambio se anota en el historial.
     */
    async editRequest(actorId: string, id: string, input: RequestEdit): Promise<"editado" | "pedido" | "igual"> {
      const actor = await actorOf(actorId, "concesionaria");
      const [op, settings] = await Promise.all([operationOf(id), settingsOf()]);
      ensure(op.dealerId === actor.dealerId && sentByDealer(op), "No tenés acceso a este pedido.");
      ensure(acceptsChanges(op), "Este pedido ya no se puede cambiar. Hablá con tu asesor.");
      ensure(input.term && (settings.terms.includes(input.term) || input.term === op.term), "Elegí un plazo disponible.");
      ensure(input.clientType in CLIENT_TYPES, "Elegí el tipo de cliente.");
      const result = checkAmounts({ ...input, currency: op.currency }, settings);
      const note = input.note.trim();
      ensure(note.length <= 300, "El comentario puede tener hasta 300 letras.");
      const next = {
        vehicle: checkVehicle(input.vehicle, false),
        vehicleValue: input.vehicleValue!,
        amount: input.amount!,
        term: input.term,
        clientType: input.clientType,
      };
      const changes = changesOf(op, next);
      if (!changes.length && !note) return "igual";

      if (!isPending(op)) {
        await log(op.id, actor.id, CHANGE_REQUESTED + [...changes, ...(note ? [`"${note}"`] : [])].join("; "));
        return "pedido";
      }
      if (changes.length) {
        const charges = repriced(op, next.amount, next.term, tableFor(await ds.dealerRates.list(), op));
        await ds.operations.update(op.id, { ...next, requestedAmount: next.amount, ...charges, updatedAt: iso() });
        const reviewed = next.amount !== op.amount || next.vehicleValue !== op.vehicleValue || next.term !== op.term;
        const outcome = result.status === "automatica" ? "está dentro del monto automático" : "por el monto, la tiene que evaluar un asesor";
        const revalued = next.vehicleValue !== op.vehicleValue || changesOf(op, { ...op, vehicle: next.vehicle }).length > 0;
        await log(op.id, actor.id, `Pedido editado: ${changes.join("; ")}.${reviewed ? ` Se volvió a evaluar: ${outcome}.` : ""}`);
        if (revalued) await checkValue({ ...op, ...next }, actor);
      }
      if (note) await log(op.id, actor.id, `${CHANGE_REQUESTED}"${note}"`);
      return "editado";
    },

    /** Lo que mandó una concesionaria no se borra: queda cancelado, con su historial. */
    async cancelOperation(actorId: string, id: string) {
      const actor = await actorOf(actorId, "cliente", "concesionaria", "admin");
      const op = await operationOf(id);
      if (actor.role === "admin") {
        await ensureNotTaken(op, actor);
        ensure(op.status !== "liberada", "No se puede eliminar un crédito con el dinero liberado.");
      } else {
        ensure(actor.role === "cliente" ? op.clientId === actor.id : op.createdBy === actor.id, "Solo puede cancelarla quien la pidió.");
        ensure(op.status === "en_revision", "Ya no se puede cancelar desde acá. Hablá con tu asesor.");
      }
      if (actor.role !== "admin" && sentByDealer(op)) {
        const reason = actor.role === "cliente" ? CANCELLED_BY.cliente : CANCELLED_BY.concesionaria;
        await ds.operations.update(op.id, { status: "rechazada", rejectionReason: reason, updatedAt: iso() });
        await log(op.id, actor.id, reason.slice(0, -1), { status: "rechazada" });
        return;
      }
      await removeOperation(id);
    },

    /* ---------- Asesor ---------- */

    async takeOperation(actorId: string, id: string) {
      const actor = await actorOf(actorId, "asesor", "admin");
      const op = await operationOf(id);
      if (op.advisorId === actor.id) return;
      await ensureNotTaken(op, actor);
      ensure(isAvailable(op), "La operación ya está cerrada.");
      const taken = await ds.operations.updateIf(id, { advisorId: op.advisorId, status: op.status }, { advisorId: actor.id, updatedAt: iso() });
      ensure(taken, "Otra persona la tomó recién. Actualizá la página.");
      await log(id, actor.id, `${actor.name} tomó la operación`);
    },

    /** Deja la operación libre, en la etapa en la que está, para que la siga otra persona. */
    async releaseOperation(actorId: string, id: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(isOpen(op.status), "La operación ya está cerrada.");
      if (await ds.operations.updateIf(id, { advisorId: actor.id }, { advisorId: null, updatedAt: iso() })) {
        await log(id, actor.id, `${actor.name} soltó la operación`);
      }
    },

    async checkBureau(actorId: string, id: string) {
      const { actor, op } = await assigned(actorId, id);
      if (op.bureauCheckedAt) return;
      await ds.operations.update(op.id, { bureauCheckedAt: iso() });
      await log(op.id, actor.id, "Situación en el BCRA consultada", { internal: true });
    },

    async adjustTerms(actorId: string, id: string, input: { amount: number; term: number }) {
      const { actor, op } = await assigned(actorId, id);
      const settings = await settingsOf();
      ensure(op.status === "en_revision", "El monto solo se ajusta durante la revisión.");
      ensure(settings.terms.includes(input.term) || input.term === op.term, "Elegí un plazo disponible.");
      if (input.amount === op.amount && input.term === op.term) return;
      checkAmounts({ ...op, ...input }, settings);
      const charges = repriced(op, input.amount, input.term, tableFor(await ds.dealerRates.list(), op));
      await ds.operations.update(op.id, { amount: input.amount, term: input.term, ...charges, updatedAt: iso() });
      await log(op.id, actor.id, charges.monthlyRate === op.monthlyRate ? "Monto y plazo ajustados" : "Monto, plazo y tasa ajustados");
    },

    /** Un admin o el asesor asignado decide con qué valor sigue: el propuesto o el de referencia. */
    async confirmValue(actorId: string, id: string, choice: "propuesto" | "referencia") {
      const [actor, op, events] = await Promise.all([actorOf(actorId, "asesor", "admin"), operationOf(id), ds.events.list()]);
      await ensureNotTaken(op, actor);
      ensure(actor.role === "admin" || op.advisorId === actor.id, "Primero tomá la operación para poder gestionarla.");
      const flag = valueFlagOf(events, id);
      ensure(flag && isValuePending(events, op), "El valor de este auto ya está confirmado.");
      const vehicleValue = choice === "referencia" ? flag.reference : op.vehicleValue;
      const { maxAmount, status } = quote({ ...op, vehicleValue }, await settingsOf());
      ensure(status !== "excede", `Con ese valor el máximo es ${money(maxAmount, op.currency)}. Primero hay que bajar el monto.`);
      if (vehicleValue !== op.vehicleValue) await ds.operations.update(id, { vehicleValue, updatedAt: iso() });
      await log(id, actor.id, `${VALUE_SETTLED}: ${money(vehicleValue, op.currency)}`);
    },

    async approve(actorId: string, id: string, payoutDate: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(op.status === "en_revision", "Esta solicitud ya fue resuelta.");
      ensure(!isValuePending(await ds.events.list(), op), "Antes de aprobar, confirmá el valor del auto.");
      ensure(op.bureauCheckedAt, "Antes de aprobar, consultá la situación en el BCRA.");
      checkAmounts(op, await settingsOf());
      ensure(payoutDate >= argentinaDay(clock()), "La fecha estimada de pago no puede ser anterior a hoy.");
      await moveTo(op, actor, "aprobada", { payoutDate, approvedAt: iso(), rejectionReason: null });
    },

    async reject(actorId: string, id: string, reason: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(op.status === "en_revision", "Esta solicitud ya fue resuelta.");
      ensure(reason.trim().length >= 10, "Contale al cliente el motivo, con al menos 10 letras.");
      await moveTo(op, actor, "rechazada", { rejectionReason: reason.trim() });
    },

    async setPayoutDate(actorId: string, id: string, payoutDate: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(op.approvedAt && isOpen(op.status), "La fecha se cambia entre la aprobación y el pago.");
      if (payoutDate === op.payoutDate) return;
      ensure(payoutDate >= argentinaDay(clock()), "La fecha estimada de pago no puede ser anterior a hoy.");
      await ds.operations.update(op.id, { payoutDate, updatedAt: iso() });
      await log(op.id, actor.id, "Fecha estimada de pago actualizada");
    },

    async requestDocuments(actorId: string, id: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(op.status === "aprobada", "La operación tiene que estar aprobada.");
      await moveTo(op, actor, "documentacion");
    },

    async startRegistration(actorId: string, id: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(op.status === "documentacion", "La operación tiene que estar en documentación.");
      const docs = (await ds.documents.list()).filter((d) => d.operationId === id);
      const missing = docs.filter((d) => d.status !== "verificado").length;
      ensure(!missing, `${missing === 1 ? "Falta verificar 1 documento" : `Faltan verificar ${missing} documentos`}.`);
      ensure(op.vehicle.plate, "Falta cargar la patente del auto.");
      await moveTo(op, actor, "prenda_en_inscripcion");
    },

    async confirmRegistration(actorId: string, id: string, registryNumber: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(op.status === "prenda_en_inscripcion", "La prenda tiene que estar en inscripción.");
      ensure(registryNumber.trim().length >= 4, "Ingresá el número de inscripción de la prenda.");
      await moveTo(op, actor, "prenda_inscripta", { registryNumber: registryNumber.trim() });
    },

    async release(actorId: string, id: string) {
      const { actor, op } = await assigned(actorId, id);
      ensure(op.status === "prenda_inscripta" && op.registryNumber, "El dinero se libera recién con la prenda inscripta.");
      await moveTo(op, actor, "liberada", { releasedAt: iso(), payoutDate: argentinaDay(clock()) });
    },

    async goBack(actorId: string, id: string) {
      const { actor, op } = await assigned(actorId, id);
      const target = isCancelled(op) ? null : previousStage(op.status);
      ensure(target, "Esta operación no puede volver atrás.");
      const patch: Partial<Operation> =
        target === "en_revision"
          ? { approvedAt: null, payoutDate: null, rejectionReason: null }
          : target === "prenda_en_inscripcion"
            ? { registryNumber: null }
            : {};
      await ds.operations.update(op.id, { ...patch, status: target, updatedAt: iso() });
      await log(op.id, actor.id, `Volvió a ${STATUS[target].label.toLowerCase()}`, { status: target });
    },

    /* ---------- Documentos ---------- */

    async uploadDocument(actorId: string, documentId: string, file: Upload) {
      const { actor, doc, op } = await documentOf(actorId, documentId);
      ensure(doc.status !== "verificado", "Este documento ya está verificado.");
      checkFile(file);
      const stored = await ds.files.confirm(file);
      if (doc.fileUrl) await ds.files.remove(doc.fileUrl);
      await ds.documents.update(doc.id, {
        status: "cargado",
        fileName: stored.name,
        fileSize: stored.size,
        fileUrl: stored.path,
        note: null,
        updatedAt: iso(),
      });
      await log(op.id, actor.id, `${DOCUMENTS[doc.kind].label}: archivo cargado`);
    },

    async removeDocumentFile(actorId: string, documentId: string) {
      const { actor, doc, op } = await documentOf(actorId, documentId);
      ensure(doc.status !== "pendiente", "No hay ningún archivo para quitar.");
      ensure(doc.status !== "verificado" || actor.role !== "cliente", "Este documento ya está verificado.");
      if (doc.fileUrl) await ds.files.remove(doc.fileUrl);
      await ds.documents.update(doc.id, {
        status: "pendiente",
        fileName: null,
        fileSize: null,
        fileUrl: null,
        note: null,
        updatedAt: iso(),
      });
      await log(op.id, actor.id, `${DOCUMENTS[doc.kind].label}: archivo quitado`);
    },

    async verifyDocument(actorId: string, documentId: string) {
      const { actor, doc, op } = await documentOf(actorId, documentId);
      ensure(actor.role !== "cliente", "Solo el equipo verifica documentos.");
      ensure(doc.fileName, "Todavía no hay un archivo para verificar.");
      if (doc.status === "verificado") return;
      await ds.documents.update(doc.id, { status: "verificado", note: null, updatedAt: iso() });
      await log(op.id, actor.id, `${DOCUMENTS[doc.kind].label}: verificado`);
    },

    async observeDocument(actorId: string, documentId: string, note: string) {
      const { actor, doc, op } = await documentOf(actorId, documentId);
      ensure(actor.role !== "cliente", "Solo el equipo observa documentos.");
      ensure(doc.fileName, "Todavía no hay un archivo para observar.");
      ensure(note.trim().length >= 5, "Explicá qué hay que corregir.");
      if (doc.status === "observado" && doc.note === note.trim()) return;
      await ds.documents.update(doc.id, { status: "observado", note: note.trim(), updatedAt: iso() });
      await log(op.id, actor.id, `${DOCUMENTS[doc.kind].label}: hay que corregirlo`);
    },

    /* ---------- Admin ---------- */

    async saveUser(actorId: string, input: UserInput, id?: string): Promise<User> {
      await actorOf(actorId, "admin");
      const contact = checkContact(input);
      const isClient = input.role === "cliente";
      const cuit = isClient && input.cuit ? storedIdentity(input.cuit) : null;
      ensure(!isClient || (input.cuit && isValidIdentity(input.cuit)), "El documento no es válido. Revisá los números del DNI, CUIT o CUIL.");
      ensure(input.role !== "concesionaria" || input.dealerId, "Elegí a qué concesionaria pertenece.");
      await checkUnique({ email: contact.email, cuit }, id);
      const row = {
        ...contact,
        role: input.role,
        cuit,
        clientType: isClient ? (input.clientType ?? "particular") : null,
        dealerId: input.role === "concesionaria" ? input.dealerId : null,
      };
      if (!id) return createUser(row, input.password);
      if (input.password) checkPassword(input.password);

      const current = await ds.users.get(id);
      ensure(current, "El usuario ya no existe.");
      if (current.role !== input.role) {
        ensure(id !== actorId, "No podés cambiar tu propio rol.");
        const ops = await ds.operations.list();
        ensure(
          !ops.some((op) => [op.clientId, op.advisorId, op.createdBy].includes(id)),
          "Tiene operaciones a su nombre: no se le puede cambiar el rol.",
        );
      }
      await ds.accounts.save(id, { email: row.email, password: input.password || undefined });
      return ds.users.update(id, row);
    },

    async setUserActive(actorId: string, id: string, active: boolean) {
      await actorOf(actorId, "admin");
      ensure(id !== actorId, "No podés suspender tu propio usuario.");
      const user = await ds.users.get(id);
      ensure(user, "El usuario ya no existe.");
      await ds.users.update(id, { active });
      if (active) return;
      for (const op of await ds.operations.list()) {
        if (op.advisorId !== id || !isOpen(op.status)) continue;
        await ds.operations.update(op.id, { advisorId: null, updatedAt: iso() });
        await log(op.id, actorId, "La operación volvió a la cola");
      }
    },

    async deleteUser(actorId: string, id: string) {
      await actorOf(actorId, "admin");
      ensure(id !== actorId, "No podés eliminar tu propio usuario.");
      const [ops, events] = await Promise.all([ds.operations.list(), ds.events.list()]);
      const used =
        ops.some((op) => [op.clientId, op.advisorId, op.createdBy].includes(id)) ||
        events.some((event) => event.actorId === id);
      ensure(!used, "Tiene operaciones a su nombre. Podés suspenderlo para quitarle el acceso.");
      await ds.accounts.remove(id);
      await ds.users.remove(id);
    },

    /** Al dar de alta una concesionaria se crea también su primer usuario. */
    async createDealer(actorId: string, input: DealerInput, contactName: string, password: string): Promise<Dealer> {
      await actorOf(actorId, "admin");
      const row = await checkDealer(input);
      const contact = checkContact({ name: contactName, email: row.email, phone: row.phone });
      await checkUnique({ email: contact.email, cuit: null });
      checkPassword(password);
      const dealer = await ds.dealers.create({ ...row, active: true, createdAt: iso() });
      try {
        await createUser({ ...contact, role: "concesionaria", cuit: null, clientType: null, dealerId: dealer.id }, password);
      } catch (error) {
        await ds.dealers.remove(dealer.id);
        throw error;
      }
      return dealer;
    },

    async updateDealer(actorId: string, id: string, input: DealerInput) {
      await actorOf(actorId, "admin");
      return ds.dealers.update(id, await checkDealer(input, id));
    },

    async setDealerActive(actorId: string, id: string, active: boolean) {
      await actorOf(actorId, "admin");
      await ds.dealers.update(id, { active });
      for (const user of await ds.users.list()) {
        if (user.dealerId === id) await ds.users.update(user.id, { active });
      }
    },

    /** Reemplaza las tasas de la concesionaria. No toca las operaciones ya pedidas. */
    async updateDealerRates(actorId: string, dealerId: string, input: DealerRates["pricing"]) {
      await actorOf(actorId, "admin");
      ensure(await ds.dealers.get(dealerId), "La concesionaria ya no existe.");
      const pricing: DealerRates["pricing"] = {};
      for (const currency of ["ARS", "USD"] as const) {
        const table = input[currency];
        if (table) pricing[currency] = checkTable(table);
      }
      const current = (await ds.dealerRates.list()).find((r) => r.dealerId === dealerId);
      if (current) await ds.dealerRates.update(current.id, { pricing });
      else await ds.dealerRates.create({ dealerId, pricing, createdAt: iso() });
    },

    async deleteDealer(actorId: string, id: string) {
      await actorOf(actorId, "admin");
      const ops = await ds.operations.list();
      ensure(!ops.some((op) => op.dealerId === id), "Tiene operaciones a su nombre. Podés suspenderla para quitarle el acceso.");
      for (const user of await ds.users.list()) {
        if (user.dealerId !== id) continue;
        await ds.accounts.remove(user.id);
        await ds.users.remove(user.id);
      }
      await ds.dealers.remove(id);
    },

    async updateSettings(actorId: string, input: Omit<Settings, "id" | "currencies"> & Partial<Pick<Settings, "currencies">>) {
      await actorOf(actorId, "admin");
      ensure(input.autoLtv > 0 && input.maxLtv <= 100, "Los topes tienen que estar entre 1% y 100%.");
      ensure(input.autoLtv <= input.maxLtv, "El tope automático no puede superar al tope máximo.");
      ensure(
        Object.values(input.rates).every(validRate),
        "Las tasas tienen que estar entre 0% y 50% mensual.",
      );
      ensure(input.terms.length > 0, "Dejá al menos un plazo disponible.");
      ensure(input.terms.every((t) => Number.isInteger(t) && t >= 1 && t <= 120), "Los plazos van de 1 a 120 meses.");
      ensure(!input.currencies || input.currencies.length > 0, "Dejá al menos una moneda disponible.");
      ensure(isValidPhone(input.companyPhone), "El WhatsApp de la empresa no es válido.");
      ensure(isValidEmail(input.companyEmail), "El email de la empresa no es válido.");
      await ds.settings.update(SETTINGS_ID, {
        autoLtv: input.autoLtv,
        maxLtv: input.maxLtv,
        rates: { ARS: input.rates.ARS, USD: input.rates.USD },
        // Sin indicarlas, quedan las que ya había.
        ...(input.currencies && { currencies: input.currencies }),
        companyPhone: input.companyPhone,
        companyEmail: input.companyEmail,
        terms: [...new Set(input.terms)].sort((a, b) => a - b),
      });
    },

    async getBureauReport(actorId: string, id: string) {
      const actor = await actorOf(actorId, "asesor", "admin");
      const op = await operationOf(id);
      ensure(actor.role === "admin" || !op.advisorId || op.advisorId === actor.id, "No tenés acceso a esta operación.");
      ensure(op.bureauCheckedAt, "Todavía no se consultó la situación en el BCRA.");
      const client = await ds.users.get(op.clientId);
      ensure(client?.cuit, "Falta el CUIT del cliente.");
      return ds.bureau.getByCuit(client.cuit);
    },
  };

  /** Crea el usuario con su acceso. Si el acceso falla, no queda a medias. */
  async function createUser(row: Omit<User, "id" | "active" | "createdAt">, password: string | undefined): Promise<User> {
    checkPassword(password);
    const user = await ds.users.create({ ...row, active: true, createdAt: iso() });
    try {
      await ds.accounts.save(user.id, { email: user.email, password });
    } catch (error) {
      await ds.users.remove(user.id);
      throw error;
    }
    return user;
  }

  async function checkDealer(input: DealerInput, exceptId?: string): Promise<DealerInput> {
    ensure(input.name.trim().length >= 3, "Ingresá el nombre de la concesionaria.");
    const cuit = normalizeCuit(input.cuit);
    ensure(isValidCuit(cuit), "El CUIT no es válido. Revisá los 11 números.");
    ensure(input.city.trim(), "Ingresá la localidad.");
    const contact = checkContact(input);
    const others = (await ds.dealers.list()).filter((d) => d.id !== exceptId);
    ensure(!others.some((d) => d.cuit === cuit), "Ya hay una concesionaria con ese CUIT.");
    return { ...contact, cuit, city: input.city.trim() };
  }

  return platform;
}

export type Platform = ReturnType<typeof createPlatform>;
