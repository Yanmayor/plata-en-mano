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
