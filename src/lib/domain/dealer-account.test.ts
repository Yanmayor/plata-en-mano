import { describe, expect, it } from "vitest";
import { accountOf, payoutOf } from "./dealer-account";
import type { OperationStatus } from "./types";

const op = (code: string, amount: number, status: OperationStatus) => ({ code, amount, status });

describe("cuenta de la concesionaria", () => {
  it("calcula lo que falta de cada prenda", () => {
    expect(payoutOf(op("A", 8_500, "prenda_inscripta"), { A: 4_000 })).toEqual({ due: 8_500, paid: 4_000, left: 4_500 });
    expect(payoutOf(op("A", 8_500, "aprobada"), {})).toEqual({ due: 8_500, paid: 0, left: 8_500 });
    expect(payoutOf(op("A", 8_500, "liberada"), { A: 4_000 })).toEqual({ due: 8_500, paid: 8_500, left: 0 });
    expect(payoutOf(op("A", 3_000, "aprobada"), { A: 4_000 })!.left).toBe(0);
  });

  it("no debe nada por lo que no se aprobó", () => {
    expect(payoutOf(op("A", 8_500, "en_revision"), { A: 4_000 })).toBeNull();
    expect(payoutOf(op("A", 8_500, "rechazada"), {})).toBeNull();
  });

  it("los totales son la suma de las prendas", () => {
    const list = [op("A", 8_500, "prenda_inscripta"), op("B", 5_000, "liberada"), op("C", 9_000, "en_revision")];
    expect(accountOf(list, { A: 4_000 }, { B: 1_250, Z: 99 })).toEqual({ due: 13_500, paid: 9_000, left: 4_500, clientsOwe: 1_250 });
  });
});
