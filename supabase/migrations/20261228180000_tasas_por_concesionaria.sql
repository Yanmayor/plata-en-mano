-- Tasas propias de cada concesionaria, según el monto del préstamo.
-- Solo agrega: las operaciones que ya existen quedan con cargos en cero.

begin;

-- Va aparte de dealers porque a esa tabla la lee cualquiera con sesión.
create table public.dealer_rates (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null unique references public.dealers (id) on delete cascade,
  -- {"USD": {"ranges": [{"upTo": 5000, "rate": 4}, {"upTo": null, "rate": 3}], "openingFee": 0, "installmentFee": 0, "rounding": 0}}
  pricing jsonb not null default '{}' check (jsonb_typeof(pricing) = 'object'),
  created_at timestamptz not null default now()
);

-- Igual que la tasa, los cargos quedan fijos en cada operación al crearla.
alter table public.operations
  add column opening_fee numeric not null default 0 check (opening_fee >= 0),
  add column installment_fee numeric not null default 0 check (installment_fee >= 0),
  add column rounding numeric not null default 0 check (rounding >= 0);

alter table public.dealer_rates enable row level security;
revoke all on public.dealer_rates from anon, authenticated;
grant select on public.dealer_rates to authenticated;
grant all on public.dealer_rates to service_role;

-- Cada concesionaria ve solo sus tasas. Los clientes, ninguna.
create policy "leer tasas" on public.dealer_rates for select to authenticated
  using (
    (select (app.me()).role) in ('asesor', 'admin')
    or dealer_id = (select (app.me()).dealer_id)
  );

commit;
