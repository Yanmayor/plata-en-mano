-- Plata en Mano: tablas, permisos de lectura y archivos.
-- Se pega una sola vez en Supabase > SQL Editor > Run.
--
-- Idea general: cada persona LEE solo lo que le toca (políticas de abajo) y nadie
-- ESCRIBE directo en la base. Los cambios pasan por el servidor de Next.js, que
-- valida las reglas del negocio y escribe con la clave secreta.

begin;

/* ---------- Tablas ---------- */

create table public.dealers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cuit text not null unique check (cuit ~ '^\d{11}$'),
  city text not null,
  email text not null,
  phone text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- La contraseña no está acá: la guarda Supabase en auth.users.
-- auth_id queda vacío si la persona todavía no tiene acceso (por ejemplo, un
-- cliente que cargó una concesionaria).
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique references auth.users (id) on delete set null,
  role text not null default 'cliente' check (role in ('cliente', 'concesionaria', 'asesor', 'admin')),
  name text not null,
  email text not null unique check (email = lower(email)),
  phone text not null default '',
  cuit text unique check (cuit ~ '^\d{11}$'),
  client_type text check (client_type in ('particular', 'monotributista', 'empresa')),
  dealer_id uuid references public.dealers (id),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((role = 'concesionaria') = (dealer_id is not null))
);

create table public.operations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  type text not null check (type in ('compra', 'garantia')),
  currency text not null check (currency in ('ARS', 'USD')),
  vehicle_value numeric not null check (vehicle_value > 0),
  requested_amount numeric not null check (requested_amount > 0),
  amount numeric not null check (amount > 0 and amount <= vehicle_value),
  term integer not null check (term between 1 and 120),
  monthly_rate numeric not null check (monthly_rate >= 0),
  client_type text not null check (client_type in ('particular', 'monotributista', 'empresa')),
  vehicle_brand text not null,
  vehicle_model text not null,
  vehicle_year integer not null,
  vehicle_plate text,
  client_id uuid not null references public.profiles (id),
  dealer_id uuid references public.dealers (id),
  advisor_id uuid references public.profiles (id),
  status text not null default 'en_revision' check (status in (
    'en_revision', 'aprobada', 'documentacion', 'prenda_en_inscripcion', 'prenda_inscripta', 'liberada', 'rechazada')),
  rejection_reason text,
  bureau_checked_at timestamptz,
  registry_number text,
  payout_date date,
  approved_at timestamptz,
  released_at timestamptz,
  paid_installments integer not null default 0 check (paid_installments between 0 and term),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- El dinero nunca sale sin la prenda inscripta.
  check (status <> 'liberada' or (registry_number is not null and released_at is not null))
);
create index on public.operations (client_id);
create index on public.operations (dealer_id);
create index on public.operations (advisor_id);
create index on public.operations (created_by);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations (id) on delete cascade,
  kind text not null check (kind in ('dni', 'ingresos', 'domicilio', 'titulo', 'verificacion', 'factura', 'contrato')),
  status text not null default 'pendiente' check (status in ('pendiente', 'cargado', 'verificado', 'observado')),
  file_name text,
  file_size bigint,
  file_url text,
  note text,
  updated_at timestamptz,
  created_at timestamptz not null default now(),
  unique (operation_id, kind)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations (id) on delete cascade,
  message text not null,
  status text,
  internal boolean not null default false,
  actor_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index on public.events (operation_id);
create index on public.events (actor_id);

create table public.settings (
  id text primary key check (id = 'general'),
  auto_ltv numeric not null,
  max_ltv numeric not null check (max_ltv <= 100),
  rate_ars numeric not null check (rate_ars >= 0),
  rate_usd numeric not null check (rate_usd >= 0),
  terms integer[] not null,
  currencies text[] not null,
  company_phone text not null,
  company_email text not null,
  created_at timestamptz not null default now(),
  check (auto_ltv > 0 and auto_ltv <= max_ltv)
);

/* ---------- Quién soy y qué puedo ver ---------- */

create schema app;
grant usage on schema app to authenticated;

-- Perfil de quien está conectado. Vacío si está suspendido.
create function app.me() returns public.profiles
language sql stable security definer set search_path = '' as $$
  select p from public.profiles p where p.auth_id = auth.uid() and p.active
$$;

create function app.can_see_operation(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.operations o, public.profiles me
    where o.id = target and me.auth_id = auth.uid() and me.active
      and case me.role
        when 'cliente' then o.client_id = me.id
        when 'concesionaria' then o.dealer_id = me.dealer_id
        when 'asesor' then o.advisor_id is null or o.advisor_id = me.id
        when 'admin' then true
        else false
      end
  )
$$;

-- Personas que participan de una operación que puedo ver.
create function app.can_see_profile(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.operations o
    where target in (o.client_id, o.advisor_id, o.created_by) and app.can_see_operation(o.id)
  ) or exists (
    select 1 from public.events e where e.actor_id = target and app.can_see_operation(e.operation_id)
  )
$$;

revoke execute on all functions in schema app from public;
grant execute on all functions in schema app to authenticated;

/* ---------- Seguridad por fila (RLS) ---------- */

alter table public.dealers enable row level security;
alter table public.profiles enable row level security;
alter table public.operations enable row level security;
alter table public.documents enable row level security;
alter table public.events enable row level security;
alter table public.settings enable row level security;

-- Con sesión se puede leer (según las políticas) y nada más. Sin sesión, nada.
revoke all on public.dealers, public.profiles, public.operations, public.documents, public.events, public.settings
  from anon, authenticated;
grant select on public.dealers, public.profiles, public.operations, public.documents, public.events, public.settings
  to authenticated;
grant all on public.dealers, public.profiles, public.operations, public.documents, public.events, public.settings
  to service_role;

create policy "leer concesionarias" on public.dealers for select to authenticated
  using ((select (app.me()).id) is not null);

create policy "leer parametros" on public.settings for select to authenticated
  using ((select (app.me()).id) is not null);

create policy "leer personas" on public.profiles for select to authenticated
  using (id = (select (app.me()).id) or (select (app.me()).role) = 'admin' or app.can_see_profile(id));

create policy "leer operaciones" on public.operations for select to authenticated
  using (app.can_see_operation(id));

-- La concesionaria no ve los papeles personales del cliente.
create policy "leer documentos" on public.documents for select to authenticated
  using ((select (app.me()).role) <> 'concesionaria' and app.can_see_operation(operation_id));

-- Los movimientos internos (como la consulta al BCRA) son solo del equipo.
create policy "leer historial" on public.events for select to authenticated
  using ((not internal or (select (app.me()).role) in ('asesor', 'admin')) and app.can_see_operation(operation_id));

/* ---------- Archivos ---------- */

-- Carpeta privada, sin políticas: solo el servidor entrega permisos para subir o ver.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']);

/* ---------- Parámetros iniciales ---------- */

insert into public.settings (id, auto_ltv, max_ltv, rate_ars, rate_usd, terms, currencies, company_phone, company_email)
values ('general', 40, 80, 7.5, 3.5, '{3,6,9,10,12,15}', '{ARS,USD}', '+54 9 11 2474-7938', 'contacto@example.com');

commit;
