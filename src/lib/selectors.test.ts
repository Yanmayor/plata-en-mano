import { expect, it } from "vitest";
import { createMemorySource } from "./data/memory-source";
import { SETTINGS_ID } from "./data/source";
import { operationsFor } from "./selectors";
import { createPlatform } from "./services/platform";

it("las operaciones van de la más nueva a la más vieja", async () => {
  const now = new Date("2026-12-23T12:00:00");
  const ds = createMemorySource(now);
  const lucia = (await ds.users.get("u-lucia"))!;
  const created = await createPlatform(ds, () => now).createOperation("u-norte", {
    type: "compra", currency: "USD", vehicleValue: 10_000, amount: 4_000, term: 9, clientType: "particular", dealerId: "d-norte",
    vehicle: { brand: "Fiat", model: "Cronos", year: 2022, plate: "AF123CD" },
    client: { name: lucia.name, cuit: lucia.cuit!, email: lucia.email, phone: lucia.phone },
  });
  const [users, dealers, dealerRates, operations, documents, events, settings] = await Promise.all([
    ds.users.list(), ds.dealers.list(), ds.dealerRates.list(), ds.operations.list(), ds.documents.list(), ds.events.list(), ds.settings.get(SETTINGS_ID),
  ]);
  for (const id of ["u-norte", "u-admin"]) {
    const list = operationsFor({ users, dealers, dealerRates, operations, documents, events, settings: settings!, now }, users.find((u) => u.id === id)!);
    const dates = list.map((op) => op.createdAt);
    expect(list[0].id).toBe(created.id);
    expect(dates).toEqual([...dates].sort().reverse());
  }
});
