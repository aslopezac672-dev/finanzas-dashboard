-- Esquema de Supabase para el dashboard de finanzas.
-- Correr a mano en el SQL Editor del proyecto de Supabase (Settings > SQL Editor).
--
-- Alcance actual (ver docs/plans/2026-07-12-migracion-supabase.md): solo la
-- tabla "perfiles" (identidad para login/signup) vive en Supabase. Config
-- mensual, categorías y gastos siguen en JSON local (data/perfiles/<id>/*.json)
-- y no tienen tabla todavía — se agregarán en una iteración futura si hace
-- falta migrarlos.

create table if not exists perfiles (
  id uuid primary key,
  email text unique not null,
  password_hash text not null,
  creado_en timestamptz not null default now()
);
