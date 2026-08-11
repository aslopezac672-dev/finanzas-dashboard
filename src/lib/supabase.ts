// Cliente de Supabase server-side (service role key). Todos los datos
// financieros del dashboard viven en Supabase (ver
// docs/specs/2026-07-24-migracion-completa-supabase.md): perfiles, config
// mensual, categorías, movimientos/gastos, cuentas y gastos fijos. No
// importar desde componentes cliente.
import "server-only";
import { createClient } from "@supabase/supabase-js";

// Tipos mínimos del esquema (ver supabase/schema.sql), declarados a mano en
// vez de generados con la CLI de Supabase.
// Type alias (no interface): las tablas de Supabase necesitan tipos que
// satisfagan un index signature (Record<string, unknown>) internamente, y
// una interface no lo hace aunque sea estructuralmente compatible.
export type FilaPerfil = {
  id: string;
  email: string;
  password_hash: string;
  creado_en: string;
};

export type FilaConfigMensual = {
  perfil_id: string;
  mes: string;
  ingreso: number;
  inversion_definida: number;
  ahorro_pct: number;
  inversion_pct: number;
  presupuesto: number;
};

export type FilaCategoria = {
  id: string;
  perfil_id: string;
  tipo: "inversion" | "ahorro";
  etiqueta: string;
  monto: number;
  fecha: string;
};

export type FilaMovimiento = {
  id: string;
  perfil_id: string;
  fuente: string;
  rol: string;
  monto: number;
  descripcion: string | null;
  fecha: string;
  categoria: string | null;
  categoria_emoji: string | null;
};

export type FilaCuenta = {
  perfil_id: string;
  tipo: "ahorro" | "inversion";
  nombre: string;
  saldo_base: number;
  actualizado_en: string;
};

export type FilaGastoFijo = {
  id: string;
  perfil_id: string;
  nombre: string;
  monto: number;
  creado_en: string;
};

export type FilaGmailToken = {
  perfil_id: string;
  access_token: string;
  refresh_token: string | null;
  scope: string | null;
  token_type: string | null;
  expiry_date: number | null;
  actualizado_en: string;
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
      config_mensual: {
        Row: FilaConfigMensual;
        Insert: FilaConfigMensual;
        Update: Partial<FilaConfigMensual>;
        Relationships: [];
      };
      categorias: {
        Row: FilaCategoria;
        Insert: FilaCategoria;
        Update: Partial<FilaCategoria>;
        Relationships: [];
      };
      movimientos: {
        Row: FilaMovimiento;
        Insert: FilaMovimiento;
        Update: Partial<FilaMovimiento>;
        Relationships: [];
      };
      cuentas: {
        Row: FilaCuenta;
        Insert: FilaCuenta;
        Update: Partial<FilaCuenta>;
        Relationships: [];
      };
      gastos_fijos: {
        Row: FilaGastoFijo;
        Insert: FilaGastoFijo;
        Update: Partial<FilaGastoFijo>;
        Relationships: [];
      };
      gmail_tokens: {
        Row: FilaGmailToken;
        Insert: FilaGmailToken;
        Update: Partial<FilaGmailToken>;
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
