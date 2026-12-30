import { beforeEach, describe, expect, it } from "vitest";
import { createMemorySource } from "../data/memory-source";
import type { DataSource } from "../data/source";
import { chargesOf, installmentOf, loanPosition, paymentOf, quote, scheduleOf } from "../domain/credit";
import { requestStateOf, takenBy, type RequestEdit } from "../domain/dealer-request";
import { isOpen } from "../domain/pipeline";
import { isValuePending, valueFlagOf } from "../domain/value-check";
import type { Operation, RateTable } from "../domain/types";
import { addMonths, toDay } from "../domain/dates";
import { isValidCuit, isValidPlate } from "../domain/validation";
import { professionOf } from "../domain/profession";
import { cuit } from "../format";
import { createPlatform, type NewOperation, type Platform } from "./platform";

const NOW = new Date("2026-12-23T12:00:00");
let ds: DataSource;
let api: Platform;

const request = (patch: Partial<NewOperation> = {}): NewOperation => ({
  type: "compra",
  currency: "USD",
  vehicleValue: 10_000,
  amount: 4_000,
  term: 9,
  clientType: "particular",
  vehicle: { brand: "Fiat", model: "Cronos", year: 2022, plate: "af 123 cd" },
  dealerId: "d-norte",
  client: { name: "Lucía Ferreyra", cuit: "", email: "lucia.ferreyra@example.com", phone: "+54 9 11 5550-0101" },
  ...patch,
});

beforeEach(() => {
  ds = createMemorySource(NOW);
  api = createPlatform(ds, () => NOW);
});

async function luciaRequest(patch: Partial<NewOperation> = {}) {
  const lucia = (await ds.users.get("u-lucia"))!;
  const input = request(patch);
  return { ...input, client: { ...input.client, cuit: lucia.cuit! } };
}

describe("cálculo", () => {
  // Valores tomados del cotizador de plataenmano.com.ar.
  it.each([
    [4_000, 3.5, 3, 1_428],
    [4_000, 3.5, 9, 526],
    [4_000, 3.5, 15, 347],
    [6_000, 3.5, 9, 789],
    [4_000_000, 7.5, 9, 627_069],
    [4_000_000, 7.5, 15, 453_149],
  ])("cuota de %i al %f%% en %i meses", (amount, rate, term, expected) => {
    expect(Math.round(installmentOf(amount, rate, term))).toBe(expected);
  });

  it("clasifica por porcentaje financiado", async () => {
    const settings = (await ds.settings.get("general"))!;
    const at = (amount: number) =>
      quote({ currency: "USD", amount, vehicleValue: 10_000, term: 9 }, settings).status;
    expect([at(4_000), at(4_001), at(8_000), at(8_001)]).toEqual([
      "automatica", "evaluacion", "evaluacion", "excede",
    ]);
  });

  it("el cronograma cancela el capital y respeta fin de mes", () => {
    const rows = scheduleOf(4_000, 3.5, 9, NOW);
    expect(rows.reduce((sum, r) => sum + r.capital, 0)).toBeCloseTo(4_000, 4);
    expect(toDay(addMonths(new Date("2027-01-31T12:00:00"), 1))).toBe("2027-02-28");
  });
});

describe("datos de ejemplo", () => {
  it("usa CUIT y patentes válidos y sin repetir", async () => {
    const cuits = [...(await ds.users.list()), ...(await ds.dealers.list())].flatMap((r) => r.cuit ?? []);
    expect(cuits.filter((c) => !isValidCuit(c))).toEqual([]);
    expect(new Set(cuits).size).toBe(cuits.length);
    const plates = (await ds.operations.list()).flatMap((o) => o.vehicle.plate ?? []);
    expect(plates.filter((p) => !isValidPlate(p))).toEqual([]);
  });

  it("incluye exactamente un crédito en mora", async () => {
    const ops = (await ds.operations.list()).filter((o) => o.releasedAt);
    expect(ops.filter((o) => loanPosition(o, NOW).overdue.length > 0).map((o) => o.code)).toEqual(["PM-1002"]);
  });
});

describe("circuito completo", () => {
  it("va de la solicitud al dinero liberado, sin saltear controles", async () => {
    const op = await api.createOperation("u-lucia", await luciaRequest({ amount: 6_000 }));
    expect(op).toMatchObject({ code: "PM-1017", status: "en_revision", vehicle: { plate: "AF123CD" } });
    const pay = "2027-01-10";

    await expect(api.approve("u-ana", op.id, pay)).rejects.toThrow("tomá la operación");
    await api.takeOperation("u-ana", op.id);
    await expect(api.takeOperation("u-tomas", op.id)).rejects.toThrow("La tiene tomada");
    await expect(api.approve("u-ana", op.id, pay)).rejects.toThrow("BCRA");
    await api.checkBureau("u-ana", op.id);
    await expect(api.adjustTerms("u-ana", op.id, { amount: 8_500, term: 9 })).rejects.toThrow("80%");
    await api.adjustTerms("u-ana", op.id, { amount: 5_000, term: 12 });
    await api.approve("u-ana", op.id, pay);
    await expect(api.adjustTerms("u-ana", op.id, { amount: 6_000, term: 12 })).rejects.toThrow("revisión");
    await api.requestDocuments("u-ana", op.id);
    await expect(api.startRegistration("u-ana", op.id)).rejects.toThrow("Faltan verificar 7");

    const file = { name: "doc.pdf", size: 1, type: "application/pdf", path: "x/doc.pdf" };
    const docs = (await ds.documents.list()).filter((d) => d.operationId === op.id);
    for (const doc of docs) {
      await api.uploadDocument("u-lucia", doc.id, file);
      await expect(api.verifyDocument("u-lucia", doc.id)).rejects.toThrow("Solo el equipo");
      await api.verifyDocument("u-ana", doc.id);
    }
    await api.startRegistration("u-ana", op.id);
    await expect(api.release("u-ana", op.id)).rejects.toThrow("prenda inscripta");
    await api.confirmRegistration("u-ana", op.id, "RP-1234");
    await api.release("u-ana", op.id);
    expect(await ds.operations.get(op.id)).toMatchObject({
      status: "liberada", amount: 5_000, requestedAmount: 6_000, term: 12, payoutDate: "2026-12-23",
    });
    await expect(api.goBack("u-ana", op.id)).rejects.toThrow("volver atrás");
  });

  it("rechaza con motivo y permite reabrir", async () => {
    await expect(api.reject("u-ana", "op-1013", "no")).rejects.toThrow("motivo");
    await api.reject("u-ana", "op-1013", "Los ingresos no alcanzan para la cuota.");
    expect((await ds.operations.get("op-1013"))!.status).toBe("rechazada");
    await api.goBack("u-ana", "op-1013");
    expect(await ds.operations.get("op-1013")).toMatchObject({ status: "en_revision", rejectionReason: null });
  });
});

it("repetir una acción no la vuelve a anotar en el historial", async () => {
  const doc = (await ds.documents.list()).find((d) => d.operationId === "op-1013" && d.status === "cargado")!;
  const op = (await ds.operations.get("op-1013"))!;
  const twice: [string, () => Promise<unknown>][] = [
    ["tomar", () => api.takeOperation("u-ana", "op-1014")],
    ["consultar el BCRA", () => api.checkBureau("u-ana", "op-1013")],
    ["ajustar el monto", () => api.adjustTerms("u-ana", "op-1013", { amount: 9_000, term: 12 })],
    ["editar el auto", () => api.updateVehicle("u-ana", "op-1013", { vehicle: { ...op.vehicle, year: 2020 }, vehicleValue: op.vehicleValue })],
    ["pedir una corrección", () => api.observeDocument("u-ana", doc.id, "No se lee el número.")],
    ["verificar", () => api.verifyDocument("u-ana", doc.id)],
  ];
  for (const [name, action] of twice) {
    const before = (await ds.events.list()).length;
    await action();
    await action();
    expect((await ds.events.list()).length - before, name).toBe(1);
  }
});

describe("tasas por concesionaria", () => {
  // Números inventados: las tasas reales se cargan desde la pantalla.
  const USD: RateTable = { ranges: [{ upTo: 4_000, rate: 4 }, { upTo: 6_000, rate: 3 }, { upTo: null, rate: 2 }], openingFee: 90, installmentFee: 10, rounding: 5 };
  const save = (table: RateTable) => api.updateDealerRates("u-admin", "d-norte", { USD: table });

  it("elige la tasa según el monto, con el límite incluido", () => {
    expect([1, 4_000, 4_001, 6_000, 6_001, 90_000].map((n) => chargesOf(USD, n, 9).monthlyRate)).toEqual([4, 4, 3, 3, 2, 2]);
  });

  it("suma los gastos y redondea para arriba", () => {
    // 4.000 al 4% en 9: 537,97 + 90/9 + 10 = 557,97
    expect(paymentOf(4_000, { ...chargesOf(USD, 4_000, 9), rounding: 0 }, 9)).toBeCloseTo(557.97, 2);
    expect(paymentOf(4_000, chargesOf(USD, 4_000, 9), 9)).toBe(560);
    // Una cuota que ya es múltiplo no sube otro escalón.
    expect(paymentOf(900, { monthlyRate: 0, openingFee: 0, installmentFee: 0, rounding: 5, minPayment: 0 }, 9)).toBe(100);
  });

  it("a igual plazo, pedir más nunca devuelve menos", () => {
    const pay = (table: RateTable, amount: number, term: number) => paymentOf(amount, chargesOf(table, amount, term), term);
    const steep = { ...USD, ranges: [{ upTo: 4_000, rate: 6 }, { upTo: 6_000, rate: 3 }, { upTo: 6_500, rate: 2.9 }, { upTo: null, rate: 1 }] };
    for (const table of [USD, steep, { ...steep, openingFee: 0, installmentFee: 0, rounding: 0 }]) {
      for (const term of [3, 6, 9, 10, 12, 15, 16, 18, 24]) {
        let previous = 0;
        for (let amount = 100; amount <= 12_000; amount++) {
          const payment = pay(table, amount, term);
          if (payment < previous) throw new Error(`${amount} en ${term} cuotas devuelve menos que ${amount - 1}`);
          previous = payment;
        }
      }
    }
    // Justo después del borde se iguala, el monto chico no baja y lejos del borde no cambia nada.
    expect(pay(USD, 4_001, 9)).toBe(pay(USD, 4_000, 9));
    expect(pay(USD, 4_000, 9)).toBe(560);
    expect(chargesOf(USD, 5_500, 9).minPayment).toBe(0);
  });

  it("el piso queda guardado y se recalcula al cambiar el plazo", async () => {
    await save(USD);
    const op = await api.createOperation("u-norte", await luciaRequest({ amount: 4_001, vehicleValue: 20_000 }));
    expect(op).toMatchObject({ monthlyRate: 3, minPayment: 560 });
    expect(loanPosition(op, NOW).schedule[0].payment).toBe(560);
    await api.takeOperation("u-ana", op.id);
    await api.adjustTerms("u-ana", op.id, { amount: 4_001, term: 12 });
    const longer = (await ds.operations.get(op.id))!;
    expect(longer.minPayment).toBe(paymentOf(4_000, chargesOf(USD, 4_000, 12), 12));
    await api.adjustTerms("u-ana", op.id, { amount: 3_000, term: 12 });
    expect((await ds.operations.get(op.id))!.minPayment).toBe(0);
  });

  it("vale solo para lo que manda la concesionaria y queda fija", async () => {
    await save(USD);
    const mine = await api.createOperation("u-norte", await luciaRequest());
    expect(mine).toMatchObject({ monthlyRate: 4, openingFee: 90, installmentFee: 10, rounding: 5 });
    expect((await api.createOperation("u-lucia", await luciaRequest())).monthlyRate).toBe(3.5);
    await save({ ...USD, ranges: [{ upTo: null, rate: 1 }] });
    expect((await ds.operations.get(mine.id))!.monthlyRate).toBe(4);
    const { schedule } = loanPosition(mine, NOW);
    expect(schedule[0].payment).toBe(560);
    expect(schedule[0].capital + schedule[0].interest + schedule[0].charges).toBeCloseTo(560);
    expect(schedule.reduce((sum, row) => sum + row.capital, 0)).toBeCloseTo(4_000);
  });

  it("al ajustar el monto cambia de rango; al ajustar solo el plazo, no", async () => {
    await save(USD);
    const op = await api.createOperation("u-norte", await luciaRequest());
    await api.takeOperation("u-ana", op.id);
    await save({ ...USD, ranges: [{ upTo: 4_000, rate: 9 }, { upTo: null, rate: 3 }] });
    await api.adjustTerms("u-ana", op.id, { amount: 4_000, term: 12 });
    expect((await ds.operations.get(op.id))!.monthlyRate).toBe(4);
    await api.adjustTerms("u-ana", op.id, { amount: 5_000, term: 12 });
    expect((await ds.operations.get(op.id))!.monthlyRate).toBe(3);
  });

  it("rechaza cuadros mal armados y a quien no es admin", async () => {
    const ranges = (...upTo: (number | null)[]) => save({ ...USD, ranges: upTo.map((n) => ({ upTo: n, rate: 3 })) });
    await expect(ranges()).rejects.toThrow("entre 1 y 20");
    await expect(ranges(5_000)).rejects.toThrow("sin límite");
    await expect(ranges(0, null)).rejects.toThrow("Completá");
    await expect(ranges(5_000, 5_000, null)).rejects.toThrow("mayor que el anterior");
    await expect(save({ ...USD, ranges: [{ upTo: null, rate: NaN }] })).rejects.toThrow("entre 0% y 50%");
    await expect(save({ ...USD, openingFee: -1 })).rejects.toThrow("negativos");
    await expect(api.updateDealerRates("u-norte", "d-norte", { USD })).rejects.toThrow("rol");
  });
});

describe("solicitudes", () => {
  it("valida montos, patente y archivos", async () => {
    await expect(api.createOperation("u-lucia", await luciaRequest({ amount: 9_000 }))).rejects.toThrow("80%");
    await expect(
      api.createOperation("u-lucia", await luciaRequest({ type: "garantia", vehicle: { brand: "Fiat", model: "Uno", year: 2015, plate: null } })),
    ).rejects.toThrow("patente");
    const html = { name: "x.html", size: 1, type: "text/html", path: "x/x.html" };
    await expect(api.createOperation("u-lucia", await luciaRequest({ files: { dni: html } }))).rejects.toThrow("PDF");
    expect(await ds.operations.list()).toHaveLength(16);
  });

  it("la concesionaria reutiliza al cliente existente sin pisar sus datos", async () => {
    const input = await luciaRequest();
    const op = await api.createOperation("u-norte", { ...input, dealerId: "d-costa", client: { ...input.client, phone: "11 0000 0000" } });
    expect(op).toMatchObject({ clientId: "u-lucia", dealerId: "d-norte" });
    expect((await ds.users.get("u-lucia"))!.phone).toBe("+54 9 11 5550-0101");
  });

  it("solo cancela quien la pidió, durante la revisión, y borra todo lo asociado", async () => {
    await expect(api.cancelOperation("u-lucia", "op-1014")).rejects.toThrow("quien la pidió");
    await expect(api.cancelOperation("u-lucia", "op-1011")).rejects.toThrow("asesor");
    const op = await api.createOperation("u-lucia", await luciaRequest());
    await api.cancelOperation("u-lucia", op.id);
    expect((await ds.documents.list()).filter((d) => d.operationId === op.id)).toEqual([]);
    expect(await ds.operations.get(op.id)).toBeNull();
  });
});

describe("pedidos de la concesionaria", () => {
  const sent = async () => api.createOperation("u-norte", await luciaRequest());
  const edit = (op: Operation, patch: Partial<RequestEdit> = {}): RequestEdit => ({
    vehicle: op.vehicle, vehicleValue: op.vehicleValue, amount: op.amount, term: op.term, clientType: op.clientType, note: "", ...patch,
  });
  const history = async (id: string) => (await ds.events.list()).filter((e) => e.operationId === id).map((e) => e.message);

  it("pendiente: se edita, se vuelve a evaluar y el historial guarda lo anterior", async () => {
    const table: RateTable = { ranges: [{ upTo: 4_000, rate: 4 }, { upTo: null, rate: 3 }], openingFee: 90, installmentFee: 10, rounding: 5 };
    await api.updateDealerRates("u-admin", "d-norte", { USD: table });
    const op = await sent();
    expect(requestStateOf(op)).toBe("pendiente");
    expect(await api.editRequest("u-norte", op.id, edit(op, { amount: 5_000 }))).toBe("editado");
    const after = (await ds.operations.get(op.id))!;
    expect(after).toMatchObject({ amount: 5_000, requestedAmount: 5_000, advisorId: null, status: "en_revision" });
    expect(after).toMatchObject(chargesOf(table, 5_000, op.term));
    expect((await history(op.id)).at(-1)).toBe("Pedido editado: monto de US$ 4.000 a US$ 5.000. Se volvió a evaluar: por el monto, la tiene que evaluar un asesor.");
  });

  it("en proceso: el cambio queda anotado y el pedido no se toca", async () => {
    const op = await sent();
    await api.takeOperation("u-ana", op.id);
    const before = (await ds.operations.get(op.id))!;
    expect(requestStateOf(before)).toBe("proceso");
    expect(await api.editRequest("u-norte", op.id, edit(op, { amount: 5_000, note: "Cambió el celular" }))).toBe("pedido");
    expect(await ds.operations.get(op.id)).toEqual(before);
    expect((await history(op.id)).at(-1)).toBe('Pidió un cambio: monto de US$ 4.000 a US$ 5.000; "Cambió el celular"');
    await expect(api.updateVehicle("u-norte", op.id, { vehicle: { ...op.vehicle, year: 2020 }, vehicleValue: op.vehicleValue })).rejects.toThrow("Pedí el cambio");
  });

  it("guardar sin cambios no suma nada, y no acepta datos inválidos ni pedidos ajenos", async () => {
    const op = await sent();
    const count = (await history(op.id)).length;
    expect(await api.editRequest("u-norte", op.id, edit(op))).toBe("igual");
    await expect(api.editRequest("u-norte", op.id, edit(op, { amount: 9_000 }))).rejects.toThrow("Financiamos hasta");
    await expect(api.editRequest("u-norte", op.id, edit(op, { vehicle: { ...op.vehicle, plate: "AE12" } }))).rejects.toThrow("patente");
    await expect(api.editRequest("u-lucia", op.id, edit(op))).rejects.toThrow("Tu rol");
    await ds.operations.update(op.id, { dealerId: "d-costa" });
    await expect(api.editRequest("u-norte", op.id, edit(op))).rejects.toThrow("acceso");
    expect(await history(op.id)).toHaveLength(count);
  });

  it("cancelar no borra nada, sale de la cola y no se puede reabrir ni editar", async () => {
    const op = await sent();
    await api.cancelOperation("u-norte", op.id);
    const after = (await ds.operations.get(op.id))!;
    expect(requestStateOf(after)).toBe("cancelado");
    expect(isOpen(after.status)).toBe(false);
    expect((await ds.documents.list()).some((d) => d.operationId === op.id)).toBe(true);
    expect((await history(op.id)).at(-1)).toBe("Cancelada por la concesionaria");
    await expect(api.takeOperation("u-ana", op.id)).rejects.toThrow("cerrada");
    await expect(api.editRequest("u-norte", op.id, edit(op, { amount: 5_000 }))).rejects.toThrow("ya no se puede");
  });
});

describe("documento y profesión del cliente", () => {
  const sendAs = (client: Partial<NewOperation["client"]>) => api.createOperation("u-norte", request({ client: { ...request().client, ...client } }));

  it("acepta un DNI, y el mismo cliente vuelve a servir", async () => {
    const first = await sendAs({ name: "Julia Prado", cuit: "99.111.222", email: "julia@example.com", profession: " Docente " });
    expect(cuit((await ds.users.get(first.clientId))!.cuit!)).toBe("99.111.222");
    expect(professionOf(await ds.events.list(), first.id)).toBe("Docente");
    const second = await sendAs({ name: "prado, julia", cuit: "99111222", email: "julia@example.com" });
    expect(second.clientId).toBe(first.clientId);
    expect(professionOf(await ds.events.list(), second.id)).toBeNull();
  });

  it("reconoce por DNI a quien ya está con CUIT, pero no con otro nombre", async () => {
    const lucia = (await ds.users.get("u-lucia"))!;
    const dni = lucia.cuit!.slice(2, 10);
    expect((await sendAs({ name: lucia.name, cuit: dni })).clientId).toBe("u-lucia");
    await expect(sendAs({ name: "Juan Pérez", cuit: dni })).rejects.toThrow("otro nombre");
  });

  it("rechaza documentos mal cargados", async () => {
    for (const cuit of ["993001", "993001112", "20-99300111-4"]) await expect(sendAs({ cuit })).rejects.toThrow("documento");
  });
});

describe("valor del auto a confirmar", () => {
  const HILUX = { brand: "Toyota", model: "Hilux", year: 2019, plate: "AE123BC" };
  const send = async (vehicleValue: number, patch: Partial<NewOperation> = {}) =>
    api.createOperation("u-norte", await luciaRequest({ vehicle: HILUX, vehicleValue, amount: 8_000, ...patch }));
  const events = async (id: string) => (await ds.events.list()).filter((e) => e.operationId === id);
  const pending = async (id: string) => isValuePending(await ds.events.list(), (await ds.operations.get(id))!);

  it("con el valor de referencia sigue normal", async () => {
    const op = await send(32_900);
    expect(await pending(op.id)).toBe(false);
    expect((await events(op.id)).map((e) => e.message)).toEqual(["Solicitud recibida"]);
  });

  it("con otro valor queda a confirmar, y la comparación es interna", async () => {
    const op = await send(36_000);
    expect(await pending(op.id)).toBe(true);
    expect(valueFlagOf(await ds.events.list(), op.id)).toEqual({ reference: 32_900, proposed: 36_000 });
    const visible = (await events(op.id)).filter((e) => !e.internal).map((e) => e.message);
    expect(visible).toEqual(["Solicitud recibida", "Valor del auto pendiente de confirmación"]);
    expect((await events(op.id)).find((e) => e.internal)!.message).toBe("Valor a confirmar: referencia US$ 32.900, puso US$ 36.000 (+US$ 3.100)");
  });

  it("no se aprueba hasta que un asesor o un admin decide", async () => {
    const op = await send(36_000);
    await api.takeOperation("u-ana", op.id);
    await api.checkBureau("u-ana", op.id);
    await expect(api.approve("u-ana", op.id, "2027-01-10")).rejects.toThrow("confirmá el valor");
    await expect(api.confirmValue("u-norte", op.id, "propuesto")).rejects.toThrow("Tu rol");
    await expect(api.confirmValue("u-admin", op.id, "referencia")).rejects.toThrow("La tiene tomada");
    await api.confirmValue("u-ana", op.id, "referencia");
    expect((await ds.operations.get(op.id))!).toMatchObject({ vehicleValue: 32_900, amount: 8_000, status: "en_revision" });
    await expect(api.confirmValue("u-ana", op.id, "propuesto")).rejects.toThrow("ya está confirmado");
    await api.approve("u-ana", op.id, "2027-01-10");
  });

  it("aceptar lo propuesto lo deja como estaba", async () => {
    const op = await send(36_000);
    await api.confirmValue("u-admin", op.id, "propuesto");
    expect((await ds.operations.get(op.id))!.vehicleValue).toBe(36_000);
    expect(await pending(op.id)).toBe(false);
  });

  it("no usa la referencia si el monto se pasa del máximo", async () => {
    const op = await send(36_000, { amount: 28_000 });
    await expect(api.confirmValue("u-admin", op.id, "referencia")).rejects.toThrow("US$ 26.320");
    expect(await pending(op.id)).toBe(true);
  });

  it("cambiar el modelo a mano no esquiva el control de la patente", async () => {
    const op = await send(41_000 , { vehicle: { ...HILUX, model: "Corolla Cross", year: 2026 } });
    expect(valueFlagOf(await ds.events.list(), op.id)).toEqual({ reference: 32_900, proposed: 41_000 });
  });

  it("al editar el pedido se vuelve a controlar", async () => {
    const op = await send(32_900);
    const base = { vehicle: op.vehicle, amount: op.amount, term: op.term, clientType: op.clientType, note: "" };
    await api.editRequest("u-norte", op.id, { ...base, vehicleValue: 36_000 });
    expect(await pending(op.id)).toBe(true);
    await api.editRequest("u-norte", op.id, { ...base, vehicleValue: 36_000, amount: 9_000 });
    expect((await events(op.id)).filter((e) => e.internal)).toHaveLength(1);
    await api.editRequest("u-norte", op.id, { ...base, vehicleValue: 32_900 });
    expect(await pending(op.id)).toBe(false);
  });
});

describe("tomar y soltar", () => {
  const PAY = "2027-01-10";
  const send = async () => (await api.createOperation("u-norte", await luciaRequest())).id;

  it("un admin la toma y la gestiona; nadie más la pisa", async () => {
    const id = await send();
    await api.takeOperation("u-admin", id);
    for (const action of [
      () => api.takeOperation("u-ana", id),
      () => api.checkBureau("u-ana", id),
      () => api.reject("u-ana", id, "No cumple los requisitos."),
      () => api.releaseOperation("u-ana", id),
    ]) await expect(action()).rejects.toThrow("La tiene tomada");
    await api.checkBureau("u-admin", id);
    if (isValuePending(await ds.events.list(), (await ds.operations.get(id))!)) await api.confirmValue("u-admin", id, "propuesto");
    await api.approve("u-admin", id, PAY);
    expect((await ds.operations.get(id))!.status).toBe("aprobada");
  });

  it("un admin no elimina lo que tiene tomado otra persona", async () => {
    const id = await send();
    await api.takeOperation("u-ana", id);
    await expect(api.cancelOperation("u-admin", id)).rejects.toThrow("La tiene tomada");
    await api.releaseOperation("u-ana", id);
    await api.cancelOperation("u-admin", id);
    expect(await ds.operations.get(id)).toBeNull();
  });

  it("si dos la toman a la vez, queda para uno solo", async () => {
    const id = await send();
    const results = await Promise.allSettled([api.takeOperation("u-ana", id), api.takeOperation("u-tomas", id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await ds.events.list()).filter((e) => e.operationId === id && e.message.endsWith("tomó la operación"))).toHaveLength(1);
  });

  it("al soltarla o al rechazarla queda disponible, sin cambiar de etapa", async () => {
    const id = await send();
    await api.takeOperation("u-ana", id);
    await api.releaseOperation("u-ana", id);
    expect((await ds.operations.get(id))!).toMatchObject({ advisorId: null, status: "en_revision" });
    await api.takeOperation("u-tomas", id);
    await api.reject("u-tomas", id, "No cumple los requisitos.");
    expect(takenBy((await ds.operations.get(id))!)).toBeNull();
    await api.takeOperation("u-admin", id);
    await api.goBack("u-admin", id);
    expect(takenBy((await ds.operations.get(id))!)).toBe("u-admin");
  });
});

describe("admin", () => {
  it("bloquea a otros roles", async () => {
    await expect(api.deleteUser("u-ana", "u-lucia")).rejects.toThrow("Tu rol");
    await expect(api.takeOperation("u-lucia", "op-1014")).rejects.toThrow("Tu rol");
  });

  it("al suspender a un asesor, sus operaciones abiertas vuelven a la cola", async () => {
    await api.setUserActive("u-admin", "u-tomas", false);
    expect((await ds.operations.get("op-1009"))!.advisorId).toBeNull();
    expect((await ds.operations.get("op-1002"))!.advisorId).toBe("u-tomas");
    await expect(api.takeOperation("u-tomas", "op-1014")).rejects.toThrow("activo");
    await api.takeOperation("u-ana", "op-1009");
  });

  it("da de alta, edita y elimina concesionarias con su usuario", async () => {
    const input = { name: "Sur Autos", cuit: "30-99002000-0", city: "Lanús", email: "sur@example.com", phone: "11 5550 0300" };
    const base = "3099002000";
    const cuit = Array.from({ length: 10 }, (_, d) => base + d).find(isValidCuit)!;
    await expect(api.createDealer("u-admin", { ...input, cuit: base + ((Number(cuit[10]) + 1) % 10) }, "Rita Gómez", "clave-larga")).rejects.toThrow("CUIT");
    const dealer = await api.createDealer("u-admin", { ...input, cuit }, "Rita Gómez", "clave-larga");
    expect((await ds.users.list()).find((u) => u.dealerId === dealer.id)?.name).toBe("Rita Gómez");
    await api.updateDealer("u-admin", dealer.id, { ...input, cuit, city: "Avellaneda" });
    await api.deleteDealer("u-admin", dealer.id);
    expect((await ds.users.list()).some((u) => u.dealerId === dealer.id)).toBe(false);
    await expect(api.deleteDealer("u-admin", "d-norte")).rejects.toThrow("suspenderla");
  });

  it("pide una contraseña al crear usuarios y no deja nada a medias si falla el acceso", async () => {
    const input = { role: "asesor" as const, name: "Rita Gómez", email: "rita@example.com", phone: "11 5550 0300", dealerId: null, cuit: null, clientType: null };
    await expect(api.saveUser("u-admin", { ...input, password: "corta" })).rejects.toThrow("al menos 8");
    const save = ds.accounts.save;
    ds.accounts.save = async () => { throw new Error("sin conexión"); };
    await expect(api.saveUser("u-admin", { ...input, password: "clave-larga" })).rejects.toThrow("sin conexión");
    ds.accounts.save = save;
    expect((await ds.users.list()).some((u) => u.email === input.email)).toBe(false);
    await api.saveUser("u-admin", { ...input, password: "clave-larga" });
  });

  it("ignora campos de más que mande el navegador", async () => {
    await api.adjustTerms("u-ana", "op-1013", { amount: 9_000, term: 12, status: "liberada" } as never);
    expect(await ds.operations.get("op-1013")).toMatchObject({ amount: 9_000, status: "en_revision" });
  });

  it("cambiar la tasa no toca los créditos existentes", async () => {
    const settings = (await ds.settings.get("general"))!;
    await expect(api.updateSettings("u-admin", { ...settings, autoLtv: 90 })).rejects.toThrow("tope automático");
    await api.updateSettings("u-admin", { ...settings, rates: { ARS: 9, USD: 4 }, terms: [12, 6, 6] });
    expect((await ds.settings.get("general"))!.terms).toEqual([6, 12]);
    expect((await ds.operations.get("op-1013"))!.monthlyRate).toBe(3.5);
  });
});
