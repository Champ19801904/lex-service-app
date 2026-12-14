-- Lex Service App: esquema inicial
-- Usuarios: se crean desde Supabase (Authentication > Users > Invite). El registro público queda desactivado.

create extension if not exists pgcrypto;

-- Perfiles y roles -------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'equipo' check (role in ('admin', 'equipo')),
  created_at timestamptz not null default now()
);

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Al invitar a un usuario se le crea su perfil. El primero en existir queda como admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    case when exists (select 1 from public.profiles) then 'equipo' else 'admin' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Clientes (cliente final al que se cobra) --------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  legal_name text,
  tax_id text,
  contact_email text,
  currency text not null default 'GTQ' check (currency in ('GTQ', 'USD')),
  default_rate numeric(12, 2) not null default 0,
  include_tax boolean not null default true,     -- proformas con IVA 12%
  requires_proforma boolean not null default true,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Bolsa compartida entre varios casos de un cliente
create table public.client_bags (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  name text not null,
  monthly_hours numeric(10, 2) not null,
  monthly_fee numeric(12, 2) not null,
  overage_rate numeric(12, 2) not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Casos (subfichas). Se identifican por cliente y caso tal como llegan en el Excel.
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  source_client text not null,
  source_case text not null,
  client_id uuid references public.clients (id) on delete set null, -- null = por asignar
  display_name text,
  billing_mode text check (billing_mode in ('hora', 'bolsa_mensual', 'bolsa_compartida')),
  rate numeric(12, 2),
  monthly_fee numeric(12, 2),
  bag_hours numeric(10, 2),
  bag_id uuid references public.client_bags (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (source_client, source_case)
);

-- Cargas de Excel
create table public.imports (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  uploaded_by uuid references public.profiles (id),
  uploaded_at timestamptz not null default now(),
  period_start date,
  period_end date,
  rows_total int not null default 0,
  rows_new int not null default 0,
  rows_duplicate int not null default 0
);

-- Proformas
create sequence public.proforma_seq;

create table public.proformas (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('PF-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.proforma_seq')::text, 3, '0')),
  client_id uuid not null references public.clients (id),
  period date not null, -- primer día del mes
  currency text not null check (currency in ('GTQ', 'USD')),
  include_tax boolean not null,
  status text not null default 'borrador' check (status in ('borrador', 'enviada', 'aprobada', 'facturada', 'anulada')),
  po_number text,
  invoice_number text,
  subtotal numeric(12, 2) not null default 0,
  tax numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  approved_at timestamptz,
  invoiced_at timestamptz
);

create table public.proforma_lines (
  id uuid primary key default gen_random_uuid(),
  proforma_id uuid not null references public.proformas (id) on delete cascade,
  position int not null default 0,
  kind text not null check (kind in ('horas', 'fee', 'excedente', 'manual')),
  case_id uuid references public.cases (id),
  description text not null,
  hours numeric(12, 4),
  rate numeric(12, 2),
  amount numeric(12, 2) not null
);

-- Registros de tiempo
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  import_id uuid references public.imports (id) on delete set null,
  case_id uuid not null references public.cases (id),
  staff text not null default '',
  work_date date not null,
  note text not null default '',
  minutes int not null check (minutes >= 0),
  billable_minutes int not null check (billable_minutes >= 0), -- igual a minutes salvo ajuste
  adjust_reason text,
  status text not null default 'pendiente' check (status in ('pendiente', 'en_proforma', 'aprobado', 'facturado', 'no_cobrable')),
  proforma_id uuid references public.proformas (id) on delete set null,
  dedupe_key text not null unique,
  created_at timestamptz not null default now()
);
create index on public.time_entries (case_id, work_date);
create index on public.time_entries (status);

-- Gastos, cargos y servicios ingresados a mano
create table public.manual_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id),
  case_id uuid references public.cases (id),
  kind text not null check (kind in ('gasto', 'cargo', 'servicio')),
  item_date date not null,
  description text not null,
  amount numeric(12, 2) not null,
  status text not null default 'pendiente' check (status in ('pendiente', 'en_proforma', 'aprobado', 'facturado')),
  proforma_id uuid references public.proformas (id) on delete set null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

-- Bitácora de cambios
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id),
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  at timestamptz not null default now()
);

-- Seguridad: solo usuarios con perfil (el equipo) ven y editan; solo admin borra.
alter table public.clients enable row level security;
alter table public.client_bags enable row level security;
alter table public.cases enable row level security;
alter table public.imports enable row level security;
alter table public.proformas enable row level security;
alter table public.proforma_lines enable row level security;
alter table public.time_entries enable row level security;
alter table public.manual_items enable row level security;

do $$
declare t text;
begin
  foreach t in array array['clients','client_bags','cases','imports','proformas','proforma_lines','time_entries','manual_items'] loop
    execute format('create policy "%1$s_select" on public.%1$I for select to authenticated using (public.is_member())', t);
    execute format('create policy "%1$s_insert" on public.%1$I for insert to authenticated with check (public.is_member())', t);
    execute format('create policy "%1$s_update" on public.%1$I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('create policy "%1$s_delete" on public.%1$I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "profiles_select" on public.profiles for select to authenticated using (public.is_member());
create policy "profiles_update_admin" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.audit_log enable row level security;
create policy "audit_select" on public.audit_log for select to authenticated using (public.is_member());
create policy "audit_insert" on public.audit_log for insert to authenticated with check (public.is_member() and user_id = auth.uid());

-- Permisos explícitos (ver también 0002)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_member(), public.is_admin() to authenticated;
