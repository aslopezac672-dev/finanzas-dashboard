// Cliente de Supabase server-side (service role key). Solo para acceso a la
// tabla "perfiles" (ver docs/plans/2026-07-12-migracion-supabase.md) — el
// resto del storage (config/categorías/gastos) sigue en JSON local. No
// importar desde componentes cliente.
import "server-only";
import { createClient } from "@supabase/supabase-js";

// Tipo mínimo del esquema (solo la tabla "perfiles", ver supabase/schema.sql).
// Se declara a mano en vez de generarlo con la CLI de Supabase porque, por
// ahora, es la única tabla que vive en la base de datos.
// Type alias (no interface): las tablas de Supabase necesitan tipos que
// satisfagan un index signature (Record<string, unknown>) internamente, y
// una interface no lo hace aunque sea estructuralmente compatible.
export type FilaPerfil = {
  id: string;
  email: string;
  password_hash: string;
  creado_en: string;
};

type Database = {
  public: {
    Tables: {
      perfiles: {
        Row: FilaPerfil;
        Insert: FilaPerfil;
        Update: Partial<FilaPerfil>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

function requerirEnv(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`${nombre} no está configurado (ver .env.local.example)`);
  }
  return valor;
}

let cliente: ReturnType<typeof createClient<Database>> | null = null;

export function supabase() {
  if (!cliente) {
    const url = requerirEnv("SUPABASE_URL");
    const serviceRoleKey = requerirEnv("SUPABASE_SERVICE_ROLE_KEY");
    cliente = createClient<Database>(url, serviceRoleKey, {
      auth: { persistSession: false },
    });
  }
  return cliente;
}
