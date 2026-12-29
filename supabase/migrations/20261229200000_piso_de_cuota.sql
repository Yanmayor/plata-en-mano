-- Piso de la cuota: a igual plazo, pedir más nunca devuelve menos.
-- Solo agrega: 0 es sin piso, así que las operaciones que ya existen no cambian.
-- Se guarda el importe y no las tasas de otros tramos, que el cliente no puede ver.

alter table public.operations
  add column min_payment numeric not null default 0 check (min_payment >= 0);
