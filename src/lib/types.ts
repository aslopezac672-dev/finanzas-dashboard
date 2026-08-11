// Tipos de dominio del dashboard de finanzas.
// Todos los montos son enteros en COP (pesos colombianos, sin decimales).

/** Fuente/origen de un correo bancario. */
export type Fuente = "bancolombia" | "davivienda" | "nu" | "happi";

/** Rol que cumple cada fuente en el dashboard. */
export type Rol = "ingreso" | "gasto" | "ahorro" | "inversion";

/**
 * Un movimiento detectado a partir de un correo. Es la unidad cruda que
 * producen los parsers antes de clasificarse manualmente.
 */
export interface Movimiento {
  id: string; // id estable (idealmente el id del mensaje de Gmail)
  fuente: Fuente;
  rol: Rol;
  /** Monto en COP, entero positivo. */
  monto: number;
  /** Descripción/comercio, si el correo lo trae. */
  descripcion?: string;
  /** Fecha del movimiento en ISO (YYYY-MM-DD). */
  fecha: string;
  /** Categoría corregida a mano (si falta, se deriva con el heurístico de categorias-gasto.ts). */
  categoria?: string;
  /** Emoji de la categoría corregida a mano. */
  categoriaEmoji?: string;
}

/**
 * Configuración mensual definida manualmente por el usuario.
 * Clave del mapa: "YYYY-MM".
 */
export interface ConfigMes {
  /** Ingreso mensual (por ahora ingresado a mano; a futuro desde Bancolombia). */
  ingreso: number;
  /** Cuánto decide invertir este mes (definido manualmente). */
  inversionDefinida: number;
  /** % del ingreso destinado a ahorro (0-100). Default 10. */
  ahorroPct?: number;
  /** % del ingreso destinado a inversión (0-100). Default 10. */
  inversionPct?: number;
  /** Presupuesto de gasto del mes en COP (para "plata restante"). */
  presupuesto?: number;
}

/** Archivo de configuración: un ConfigMes por mes. */
export interface ConfigStore {
  meses: Record<string, ConfigMes>;
}

/** Categorías/movimientos clasificados manualmente como ahorro o inversión. */
export interface Categoria {
  id: string;
  etiqueta: string;
  monto: number;
  fecha: string; // ISO YYYY-MM-DD
}

export interface CategoriasStore {
  inversiones: Categoria[];
  ahorros: Categoria[];
}

/** Archivo de gastos derivados de correos. */
export interface GastosStore {
  movimientos: Movimiento[];
}

/** Una cuenta/perfil con datos financieros propios y aislados. Vive en la tabla "perfiles" de Supabase. */
export interface Perfil {
  id: string;
  email: string;
  passwordHash: string;
  creadoEn: string; // ISO
}

/** Cuenta de ahorro o inversión con saldo base manual (máximo una por tipo). */
export interface Cuenta {
  tipo: "ahorro" | "inversion";
  nombre: string;
  saldoBase: number;
  actualizadoEn: string; // ISO
}

/** Archivo con las cuentas de ahorro/inversión del perfil. */
export interface CuentasStore {
  cuentas: Cuenta[];
}

/** Gasto recurrente (arriendo, suscripciones) que se suma todos los meses sin fecha propia. */
export interface GastoFijo {
  id: string;
  nombre: string;
  monto: number;
  creadoEn: string; // ISO
}

/** Archivo con los gastos fijos del perfil. */
export interface GastosFijosStore {
  gastosFijos: GastoFijo[];
}

/** Saldo calculado de una cuenta: saldo base + aportes automáticos acumulados. */
export interface ResumenCuenta {
  tipo: "ahorro" | "inversion";
  cuenta: Cuenta | null;
  aporteHistoricoTotal: number;
  aporteEsteMes: number;
  saldoTotal: number;
}

/** Datos agregados que consume el dashboard para un mes dado. */
export interface ResumenMensual {
  mes: string; // "YYYY-MM"
  ingreso: number;
  gastosDelMes: number;
  inversionDefinida: number;
  invertidoAcumulado: number;
  ahorradoAcumulado: number;
  /** restante = ingreso - gastosDelMes - inversionDefinida */
  restante: number;
  /** % del ingreso a ahorro (default 10). */
  ahorroPct: number;
  /** % del ingreso a inversión (default 10). */
  inversionPct: number;
  /** Presupuesto de gasto del mes (COP). */
  presupuesto: number;
  gastos: Movimiento[];
  inversiones: Categoria[];
  ahorros: Categoria[];
  gastosFijos: GastoFijo[];
}
