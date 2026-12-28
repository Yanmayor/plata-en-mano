import type { BureauReport } from "../domain/types";
import { normalizeCuit } from "../domain/validation";
import { bureauSeed } from "./seed";
import type { DataSource } from "./source";

/** Informe inventado pero estable: el mismo CUIT siempre devuelve lo mismo. */
function simulatedReport(cuit: string): BureauReport {
  const n = [...cuit].reduce((acc, d) => (acc * 31 + Number(d)) % 9973, 7);
  if (n % 5 === 0) return { cuit, worstSituation: 0, debts: [], history: Array(12).fill(0) };
  const situation = n % 7 === 0 ? 2 : 1;
  return {
    cuit,
    worstSituation: situation,
    debts: [
      {
        entity: "Banco de ejemplo",
        situation,
        amount: 350_000 + (n % 40) * 45_000,
        daysLate: situation === 2 ? 42 : 0,
      },
    ],
    history: Array.from({ length: 12 }, (_, i) => (i > 9 ? situation : 1)),
  };
}

/** Central de deudores simulada. Acá se conectaría la consulta real al BCRA. */
export const simulatedBureau: DataSource["bureau"] = {
  getByCuit: async (value) => {
    const cuit = normalizeCuit(value);
    return structuredClone(bureauSeed[cuit]) ?? simulatedReport(cuit);
  },
};
