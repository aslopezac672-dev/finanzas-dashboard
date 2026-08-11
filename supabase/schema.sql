-- Esquema de Supabase para el dashboard de finanzas.
-- Correr a mano en el SQL Editor del proyecto de Supabase (Settings > SQL Editor).
--
-- Todos los datos financieros del dashboard viven acá (ver
-- docs/specs/2026-07-24-migracion-completa-supabase.md): perfiles (identidad),
-- config mensual, categorías manuales, movimientos/gastos, cuentas de
-- ahorro/inversión y gastos fijos. Sin Row Level Security ni políticas por
-- perfil — el acceso es siempre server-side con la service role key (ver
-- src/lib/supabase.ts), nunca desde el navegador.

create table if not exists perfiles (
  id uuid primary key,
  email text unique not null,
  password_hash text not null,
  creado_en timestamptz not null default now()
);

create table if not exists config_mensual (
  perfil_id uuid not null,
  mes text not null, -- "YYYY-MM"
  ingreso bigint not null default 0,
  inversion_definida bigint not null default 0,
  ahorro_pct integer not null default 10,
  inversion_pct integer not null default 10,
  presupuesto bigint not null default 0,
  primary key (perfil_id, mes)
);

create table if not exists categorias (
  id text primary key,
  perfil_id uuid not null,
  tipo text not null check (tipo in ('inversion', 'ahorro')),
  etiqueta text not null,
  monto bigint not null,
  fecha date not null
);
create index if not exists categorias_perfil_idx on categorias (perfil_id);

create table if not exists movimientos (
  id text primary key,
  perfil_id uuid not null,
  fuente text not null,
  rol text not null,
  monto bigint not null,
  descripcion text,
  fecha date not null,
  categoria text,
  categoria_emoji text
);
create index if not exists movimientos_perfil_idx on movimientos (perfil_id);

create table if not exists cuentas (
  perfil_id uuid not null,
  tipo text not null check (tipo in ('ahorro', 'inversion')),
  nombre text not null,
  saldo_base bigint not null default 0,
  actualizado_en timestamptz not null default now(),
  primary key (perfil_id, tipo)
);

create table if not exists gastos_fijos (
  id text primary key,
  perfil_id uuid not null,
  nombre text not null,
  monto bigint not null,
  creado_en timestamptz not null default now()
);
create index if not exists gastos_fijos_perfil_idx on gastos_fijos (perfil_id);

-- Token OAuth de Gmail, uno por perfil (ver
-- docs/specs/2026-07-28-conexion-gmail-oauth.md). Nunca se guarda en un
-- archivo local ni se comparte entre perfiles.
create table if not exists gmail_tokens (
  perfil_id uuid primary key,
  access_token text not null,
  refresh_token text,
  scope text,
  token_type text,
  expiry_date bigint,
  actualizado_en timestamptz not null default now()
);
