/**
 * Pagos inventados, por código de operación. La base todavía no guarda pagos parciales
 * ni lo que deben los clientes: cuando los guarde, esto se borra.
 */

/** Lo que Plata en Mano ya le adelantó a la concesionaria por prendas sin terminar. */
export const ADVANCES: Record<string, number> = {
  "PM-1008": 4_600,
  "PM-1036": 4_700,
  "PM-1039": 3_000,
  "PM-1037": 3_500,
  "PM-1035": 4_400,
  "PM-1038": 5_000,
};

/** Lo que los clientes le deben a la concesionaria. */
export const CLIENT_DEBTS: Record<string, number> = {
  "PM-1032": 800,
  "PM-1008": 450,
  "PM-1029": 620,
  "PM-1026": 1_480,
  "PM-1030": 900,
};
