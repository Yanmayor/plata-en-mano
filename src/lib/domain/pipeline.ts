import type { DocumentKind, DocumentStatus, OperationStatus, OperationType } from "./types";

export const STAGES = [
  "en_revision",
  "aprobada",
  "documentacion",
  "prenda_en_inscripcion",
  "prenda_inscripta",
  "liberada",
] as const satisfies readonly OperationStatus[];

export type Tone = "ok" | "warn" | "bad";

export const STATUS: Record<OperationStatus, { label: string; tone: Tone; client: string; dealer: string }> = {
  en_revision: {
    label: "En revisión",
    tone: "warn",
    client: "Estamos evaluando tu solicitud. Un asesor te contacta para avanzar.",
    dealer: "Estamos evaluando al cliente. Todavía no entregues el auto.",
  },
  aprobada: {
    label: "Aprobada",
    tone: "ok",
    client: "Tu crédito está aprobado. El próximo paso es completar la documentación.",
    dealer: "El crédito está aprobado. Ahora se completa la documentación.",
  },
  documentacion: {
    label: "Documentación",
    tone: "warn",
    client: "Necesitamos toda la documentación verificada para inscribir la prenda.",
    dealer: "El asesor está verificando la documentación de la operación.",
  },
  prenda_en_inscripcion: {
    label: "Prenda en inscripción",
    tone: "warn",
    client: "El registro automotor está inscribiendo la prenda. No tenés que hacer nada.",
    dealer: "La prenda está en el registro. Cuando salga, se libera el dinero.",
  },
  prenda_inscripta: {
    label: "Prenda inscripta",
    tone: "ok",
    client: "La prenda está inscripta. Falta que autoricemos la salida del dinero.",
    dealer: "La prenda está inscripta. El asesor tiene que autorizar el pago.",
  },
  liberada: {
    label: "Dinero liberado",
    tone: "ok",
    client: "El dinero ya fue liberado. Ya podés consultar tus cuotas y vencimientos.",
    dealer: "El dinero ya fue liberado. Podés entregar el auto.",
  },
  rechazada: {
    label: "Rechazada",
    tone: "bad",
    client: "Esta vez no pudimos aprobar tu solicitud.",
    dealer: "La solicitud no fue aprobada.",
  },
};

export const DOCUMENTS: Record<DocumentKind, { label: string; hint: string }> = {
  dni: { label: "DNI", hint: "Frente y dorso" },
  ingresos: { label: "Comprobante de ingresos", hint: "Recibo de sueldo, monotributo o balance" },
  domicilio: { label: "Comprobante de domicilio", hint: "Un servicio de los últimos 3 meses" },
  factura: { label: "Factura o boleto de compra", hint: "Lo emite quien vende el auto" },
  titulo: { label: "Título del automotor", hint: "O certificado de fabricación si es 0 km" },
  verificacion: { label: "Verificación policial", hint: "Vigente, de la planta verificadora" },
  contrato: { label: "Contrato de prenda firmado", hint: "Con firmas certificadas" },
};

export const DOCUMENT_STATUS: Record<DocumentStatus, { label: string; tone: Tone | "idle" }> = {
  pendiente: { label: "Pendiente", tone: "idle" },
  cargado: { label: "Por verificar", tone: "warn" },
  verificado: { label: "Verificado", tone: "ok" },
  observado: { label: "Hay que corregir", tone: "bad" },
};

/** Lo que carga el cliente al pedir el crédito. El resto se suma después de aprobar. */
export const CLIENT_DOCUMENTS: DocumentKind[] = ["dni", "ingresos", "domicilio"];

export function documentKindsFor(type: OperationType): DocumentKind[] {
  return type === "compra"
    ? [...CLIENT_DOCUMENTS, "factura", "titulo", "verificacion", "contrato"]
    : [...CLIENT_DOCUMENTS, "titulo", "verificacion", "contrato"];
}

export function previousStage(status: OperationStatus): OperationStatus | null {
  if (status === "rechazada") return "en_revision";
  if (status === "liberada") return null;
  const index = STAGES.indexOf(status);
  return index > 0 ? STAGES[index - 1] : null;
}

export const isOpen = (status: OperationStatus) => status !== "liberada" && status !== "rechazada";
