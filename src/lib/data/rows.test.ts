import { expect, it } from "vitest";
import { fromRow, toRow } from "./rows";
import { createSeed } from "./seed";

it("todo lo que se guarda en la base vuelve igual", () => {
  const seed = createSeed(new Date("2026-12-23T12:00:00"));
  for (const row of [...seed.users, ...seed.dealers, ...seed.operations, ...seed.documents, ...seed.events, seed.settings]) {
    expect(fromRow(toRow(row))).toEqual(row);
  }
});

it("no devuelve el identificador de acceso", () => {
  expect(fromRow({ id: "1", auth_id: "secreto", dealer_id: null })).toEqual({ id: "1", dealerId: null });
});
