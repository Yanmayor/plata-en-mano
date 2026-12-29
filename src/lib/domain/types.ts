export type Role = "cliente" | "concesionaria" | "asesor" | "admin";
export type Currency = "ARS" | "USD";
export type ClientType = "particular" | "monotributista" | "empresa";
export type OperationType = "compra" | "garantia";

export type OperationStatus =
  | "en_revision"
  | "aprobada"
  | "documentacion"
  | "prenda_en_inscripcion"
  | "prenda_inscripta"
  | "liberada"
  | "rechazada";

export type DocumentStatus = "pendiente" | "cargado" | "verificado" | "observado";

export type DocumentKind =
  | "dni"
  | "ingresos"
  | "domicilio"
  | "titulo"
  | "verificacion"
  | "factura"
  | "contrato";

/** Todas las fechas son ISO 8601. `payoutDate` es solo día: AAAA-MM-DD. */
export interface User {
  id: string;
  role: Role;
  name: string;
  email: string;
  phone: string;
  cuit: string | null;
  clientType: ClientType | null;
  dealerId: string | null;
  active: boolean;
  createdAt: string;
}

export interface Dealer {
  id: string;
  name: string;
  cuit: string;
  city: string;
  email: string;
  phone: string;
  active: boolean;
  createdAt: string;
}

/** Tasa que se aplica hasta `upTo` inclusive. null: sin límite, siempre el último. */
export interface RateRange {
  upTo: number | null;
  rate: number;
}

export interface RateTable {
  /** De menor a mayor. Cada rango empieza donde termina el anterior. */
  ranges: RateRange[];
  /** Gasto total del crédito, repartido entre las cuotas. */
  openingFee: number;
  /** Cargo fijo que se suma a cada cuota. */
  installmentFee: number;
  /** La cuota se redondea para arriba a múltiplos de este número. 0: sin redondeo. */
  rounding: number;
}

/** Tasas propias de una concesionaria. La moneda que falta usa la tasa general. */
export interface DealerRates {
  id: string;
  dealerId: string;
  pricing: Partial<Record<Currency, RateTable>>;
  createdAt: string;
}

export interface Vehicle {
  brand: string;
  model: string;
  year: number;
  /** null cuando es un 0 km todavía sin patentar. */
  plate: string | null;
}

export interface Operation {
  id: string;
  code: string;
  type: OperationType;
  currency: Currency;
  vehicleValue: number;
  requestedAmount: number;
  amount: number;
  term: number;
  /** Tasa mensual en %, congelada al crear la solicitud. */
  monthlyRate: number;
  /** Cargos de la cuota, congelados igual que la tasa. */
  openingFee: number;
  installmentFee: number;
  rounding: number;
  /** Piso de la cuota para este monto y plazo. 0: sin piso. */
  minPayment: number;
  clientType: ClientType;
  vehicle: Vehicle;
  clientId: string;
  dealerId: string | null;
  advisorId: string | null;
  status: OperationStatus;
  rejectionReason: string | null;
  bureauCheckedAt: string | null;
  registryNumber: string | null;
  payoutDate: string | null;
  approvedAt: string | null;
  releasedAt: string | null;
  paidInstallments: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperationDocument {
  id: string;
  operationId: string;
  kind: DocumentKind;
  status: DocumentStatus;
  fileName: string | null;
  fileSize: number | null;
  fileUrl: string | null;
  note: string | null;
  updatedAt: string | null;
}

export interface OperationEvent {
  id: string;
  operationId: string;
  message: string;
  status: OperationStatus | null;
  /** Los eventos internos solo los ven asesores y admins. */
  internal: boolean;
  actorId: string;
  createdAt: string;
}

export interface Settings {
  id: string;
  autoLtv: number;
  maxLtv: number;
  rates: Record<Currency, number>;
  terms: number[];
  currencies: Currency[];
  companyPhone: string;
  companyEmail: string;
}

export interface BureauDebt {
  entity: string;
  situation: 1 | 2 | 3 | 4 | 5;
  amount: number;
  daysLate: number;
}

export interface BureauReport {
  cuit: string;
  worstSituation: 0 | 1 | 2 | 3 | 4 | 5;
  debts: BureauDebt[];
  /** Peor situación de cada uno de los últimos 12 meses, del más viejo al más nuevo. */
  history: number[];
}
