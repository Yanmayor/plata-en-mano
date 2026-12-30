import { describe, expect, it } from "vitest";
import { CANCELLED_BY, REQUEST_STATES, requestActions, requestStateOf, termNeedsApproval } from "./dealer-request";
import type { OperationStatus } from "./types";

const op = (status: OperationStatus, patch: { advisorId?: string; rejectionReason?: string } = {}) => ({
  status, advisorId: null, rejectionReason: null, dealerId: "d", createdBy: "u", clientId: "c", ...patch,
});

describe("operaciones de la concesionaria", () => {
  it("el plazo queda sujeto a aprobación después de 18 cuotas", () => {
    expect([6, 18, null].some(termNeedsApproval)).toBe(false);
    expect([24, 36].every(termNeedsApproval)).toBe(true);
  });

  it("cada etapa cae en un solo filtro", () => {
    expect(requestStateOf(op("en_revision"))).toBe("pendiente");
    expect(requestStateOf(op("en_revision", { advisorId: "a" }))).toBe("proceso");
    expect(requestStateOf(op("aprobada"))).toBe("aprobado");
    for (const status of ["documentacion", "prenda_en_inscripcion", "prenda_inscripta"] as const) expect(requestStateOf(op(status))).toBe("prenda");
    expect(requestStateOf(op("liberada"))).toBe("liberada");
    expect(requestStateOf(op("rechazada", { rejectionReason: "Otro motivo" }))).toBe("rechazado");
    expect(requestStateOf(op("rechazada", { rejectionReason: CANCELLED_BY.concesionaria }))).toBe("cancelado");
    expect(Object.keys(REQUEST_STATES)).toHaveLength(7);
  });

  it("solo lo pendiente se edita o cancela, y solo en lo aprobado se pide un cambio", () => {
    expect(requestActions(op("en_revision"), "u")).toEqual({ edit: "Editar", cancel: true });
    expect(requestActions(op("en_revision"), "otra")).toEqual({ edit: "Editar", cancel: false });
    expect(requestActions(op("aprobada"), "u")).toEqual({ edit: "Pedir un cambio", cancel: false });
    for (const other of [op("en_revision", { advisorId: "a" }), op("documentacion"), op("prenda_inscripta"), op("liberada"), op("rechazada")]) {
      expect(requestActions(other, "u")).toEqual({ edit: null, cancel: false });
    }
  });

  it("lo que mandó el cliente por su cuenta es solo seguimiento", () => {
    expect(requestActions({ ...op("en_revision"), createdBy: "c" }, "u")).toEqual({ edit: null, cancel: false });
  });
});
