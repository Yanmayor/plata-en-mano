/**
 * Prendas inventadas para probar dónde ubicar la vista de la concesionaria.
 * Todavía no salen de la base: personas, patentes y montos no son reales.
 */
export interface Pledge {
  code: string;
  client: string;
  plate: string;
  vehicle: string;
  /** Lo que Plata en Mano le paga a la concesionaria, en dólares. */
  amount: number;
  paid: number;
  /** Día en que se llevó a la escribanía para la firma. */
  notaryDate?: string;
  note?: string;
}

export const PLEDGES: Pledge[] = [
  { code: "P117", client: "Julián Barrios", plate: "AG508MC", vehicle: "Toyota Corolla Cross 2.0 SEG", amount: 18_500, paid: 0, notaryDate: "2026-12-28" },
  { code: "P116", client: "Romina Escalante", plate: "AE947DK", vehicle: "Chevrolet Onix Plus 1.0T", amount: 8_200, paid: 4_100, notaryDate: "2026-12-28" },
  { code: "P115", client: "Agropecuaria El Ceibo SA", plate: "AF371TH", vehicle: "Ford Ranger XLT 3.2", amount: 24_000, paid: 12_000, note: "Falta la firma del segundo titular" },
  { code: "P114", client: "Damián Ortega", plate: "AD582VR", vehicle: "Honda HR-V LX 1.8", amount: 12_600, paid: 0, notaryDate: "2026-12-26" },
  { code: "P113", client: "Vanesa Córdoba", plate: "AC019WL", vehicle: "Peugeot 308 Allure", amount: 6_800, paid: 0, note: "El cliente pidió pasar la firma a enero" },
  { code: "P112", client: "Mariana Costa", plate: "AE482KD", vehicle: "Volkswagen Amarok 2.0 TDI 4x2", amount: 11_000, paid: 0, notaryDate: "2026-12-23" },
  { code: "P111", client: "Hernán Villalba", plate: "AC157RM", vehicle: "Ford Focus Trend Plus 2.0", amount: 7_000, paid: 0, notaryDate: "2026-12-23" },
  { code: "P107", client: "Carolina Funes", plate: "AB903TS", vehicle: "Volkswagen Voyage 1.6", amount: 5_400, paid: 2_000, notaryDate: "2026-12-23" },
  { code: "P105", client: "Esteban Quinteros", plate: "AD216LP", vehicle: "Mercedes-Benz C200", amount: 9_000, paid: 0, notaryDate: "2026-12-17" },
  { code: "P102", client: "Transportes Las Lomas SRL", plate: "AF640NB", vehicle: "Peugeot Partner Patagónica 1.6 HDi", amount: 8_000, paid: 0 },
  { code: "P101", client: "Silvina Prado", plate: "AG375WC", vehicle: "Toyota Hilux 4x4 2.8 TDI", amount: 30_000, paid: 0 },
  { code: "P98", client: "Ramiro Ledesma", plate: "AA728HV", vehicle: "Fiat Palio Fire 1.4", amount: 4_000, paid: 0, note: "La prenda está en la agencia" },
  { code: "P95", client: "Noelia Britos", plate: "AC591GJ", vehicle: "Renault Sandero 1.6 16V", amount: 6_000, paid: 0, notaryDate: "2026-11-25" },
  { code: "P90", client: "Federico Maidana", plate: "AD834ZQ", vehicle: "Renault Kangoo Confort 1.6", amount: 7_000, paid: 7_000 },
  { code: "P88", client: "Lorena Paz", plate: "AE069XF", vehicle: "Mitsubishi L200 Triton 3.2", amount: 13_000, paid: 13_000 },
  { code: "P85", client: "Matías Godoy", plate: "AB264FN", vehicle: "Citroën C3 Origine", amount: 4_600, paid: 4_600 },
  { code: "P81", client: "Cecilia Navarro", plate: "AE715SG", vehicle: "Nissan Frontier XE 2.3", amount: 21_000, paid: 21_000 },
];

export const OTHER_MOVEMENTS = 12_300;
export const CLIENT_DEBTS = 1_380;
