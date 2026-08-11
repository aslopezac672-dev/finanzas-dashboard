// Capa de almacenamiento: todos los datos del dashboard (perfiles, config
// mensual, categorías, movimientos/gastos, cuentas, gastos fijos) viven en
// Supabase (ver docs/specs/2026-07-24-migracion-completa-supabase.md y
// supabase/schema.sql). Este módulo es SOLO de servidor (usa la service role
// key de Supabase). No importar desde componentes cliente.
import "server-only";
import { randomUUID } from "crypto";
import type { Credentials } from "google-auth-library";
import {
  supabase,
  type FilaPerfil,
  type FilaConfigMensual,
  type FilaCategoria,
  type FilaMovimiento,
  type FilaCuenta,
  type FilaGastoFijo,
  type FilaGmailToken,
} from "./supabase";
import type {
  ConfigStore,
  ConfigMes,
  CategoriasStore,
  Categoria,
  GastosStore,
  Movimiento,
  Fuente,
  Rol,
  CuentasStore,
  Cuenta,
  GastosFijosStore,
  GastoFijo,
  Perfil,
} from "./types";

// ----- Perfiles ---------------------------------------------------------

function filaAPerfil(fila: FilaPerfil): Perfil {
  return {
    id: fila.id,
    email: fila.email,
    passwordHash: fila.password_hash,
    creadoEn: fila.creado_en,
  };
}

export async function buscarPerfilPorEmail(email: string): Promise<Perfil | undefined> {
  const normalizado = email.trim().toLowerCase();
  const { data, error } = await supabase()
    .from("perfiles")
    .select("id, email, password_hash, creado_en")
    .eq("email", normalizado)
    .maybeSingle();
  if (error) throw error;
  return data ? filaAPerfil(data) : undefined;
}

export async function buscarPerfilPorId(id: string): Promise<Perfil | undefined> {
  const { data, error } = await supabase()
    .from("perfiles")
    .select("id, email, password_hash, creado_en")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? filaAPerfil(data) : undefined;
}

export async function crearPerfil(datos: { email: string; passwordHash: string }): Promise<Perfil> {
  const fila = {
    id: randomUUID(),
    email: datos.email.trim().toLowerCase(),
    password_hash: datos.passwordHash,
    creado_en: new Date().toISOString(),
  };
  const { data, error } = await supabase()
    .from("perfiles")
    .insert(fila)
    .select("id, email, password_hash, creado_en")
    .single();
  if (error) throw error;
  return filaAPerfil(data);
}

// ----- Config mensual -----------------------------------------------------

function filaAConfigMes(fila: FilaConfigMensual): ConfigMes {
  return {
    ingreso: fila.ingreso,
    inversionDefinida: fila.inversion_definida,
    ahorroPct: fila.ahorro_pct,
    inversionPct: fila.inversion_pct,
    presupuesto: fila.presupuesto,
  };
}

function configMesAFila(perfilId: string, mes: string, cfg: ConfigMes): FilaConfigMensual {
  return {
    perfil_id: perfilId,
    mes,
    ingreso: cfg.ingreso,
    inversion_definida: cfg.inversionDefinida,
    ahorro_pct: cfg.ahorroPct ?? 10,
    inversion_pct: cfg.inversionPct ?? 10,
    presupuesto: cfg.presupuesto ?? 0,
  };
}

export async function leerConfig(perfilId: string): Promise<ConfigStore> {
  const { data, error } = await supabase()
    .from("config_mensual")
    .select("*")
    .eq("perfil_id", perfilId);
  if (error) throw error;
  const meses: Record<string, ConfigMes> = {};
  for (const fila of data ?? []) meses[fila.mes] = filaAConfigMes(fila);
  return { meses };
}

// mutar nunca borra un mes (solo agrega/actualiza), así que persistir con
// upsert alcanza — no hace falta borrar filas viejas.
export async function guardarConfig(perfilId: string, config: ConfigStore): Promise<void> {
  const filas = Object.entries(config.meses).map(([mes, cfg]) => configMesAFila(perfilId, mes, cfg));
  if (filas.length === 0) return;
  const { error } = await supabase()
    .from("config_mensual")
    .upsert(filas, { onConflict: "perfil_id,mes" });
  if (error) throw error;
}

export async function actualizarConfig(
  perfilId: string,
  mutar: (actual: ConfigStore) => ConfigStore,
): Promise<ConfigStore> {
  const actual = await leerConfig(perfilId);
  const nuevo = mutar(actual);
  await guardarConfig(perfilId, nuevo);
  return nuevo;
}

// ----- Categorías (ahorro/inversión manuales) ------------------------------

function filaACategoria(fila: FilaCategoria): Categoria {
  return { id: fila.id, etiqueta: fila.etiqueta, monto: fila.monto, fecha: fila.fecha };
}

function categoriaAFila(
  perfilId: string,
  tipo: "inversion" | "ahorro",
  cat: Categoria,
): FilaCategoria {
  return {
    id: cat.id,
    perfil_id: perfilId,
    tipo,
    etiqueta: cat.etiqueta,
    monto: cat.monto,
    fecha: cat.fecha,
  };
}

export async function leerCategorias(perfilId: string): Promise<CategoriasStore> {
  const { data, error } = await supabase().from("categorias").select("*").eq("perfil_id", perfilId);
  if (error) throw error;
  const filas = data ?? [];
  return {
    inversiones: filas.filter((f) => f.tipo === "inversion").map(filaACategoria),
    ahorros: filas.filter((f) => f.tipo === "ahorro").map(filaACategoria),
  };
}

// Sobreescribe todas las categorías del perfil (borrar + insertar), igual
// semántica que reescribir el JSON completo. Volumen siempre pequeño.
export async function guardarCategorias(perfilId: string, cats: CategoriasStore): Promise<void> {
  const { error: errDel } = await supabase().from("categorias").delete().eq("perfil_id", perfilId);
  if (errDel) throw errDel;
  const filas = [
    ...cats.inversiones.map((c) => categoriaAFila(perfilId, "inversion", c)),
    ...cats.ahorros.map((c) => categoriaAFila(perfilId, "ahorro", c)),
  ];
  if (filas.length === 0) return;
  const { error } = await supabase().from("categorias").insert(filas);
  if (error) throw error;
}

export async function actualizarCategorias(
  perfilId: string,
  mutar: (actual: CategoriasStore) => CategoriasStore,
): Promise<CategoriasStore> {
  const actual = await leerCategorias(perfilId);
  const nuevo = mutar(actual);
  await guardarCategorias(perfilId, nuevo);
  return nuevo;
}

// ----- Movimientos / gastos --------------------------------------------------

function filaAMovimiento(fila: FilaMovimiento): Movimiento {
  return {
    id: fila.id,
    fuente: fila.fuente as Fuente,
    rol: fila.rol as Rol,
    monto: fila.monto,
    descripcion: fila.descripcion ?? undefined,
    fecha: fila.fecha,
    categoria: fila.categoria ?? undefined,
    categoriaEmoji: fila.categoria_emoji ?? undefined,
  };
}

function movimientoAFila(perfilId: string, m: Movimiento): FilaMovimiento {
  return {
    id: m.id,
    perfil_id: perfilId,
    fuente: m.fuente,
    rol: m.rol,
    monto: m.monto,
    descripcion: m.descripcion ?? null,
    fecha: m.fecha,
    categoria: m.categoria ?? null,
    categoria_emoji: m.categoriaEmoji ?? null,
  };
}

export async function leerGastos(perfilId: string): Promise<GastosStore> {
  const { data, error } = await supabase().from("movimientos").select("*").eq("perfil_id", perfilId);
  if (error) throw error;
  return { movimientos: (data ?? []).map(filaAMovimiento) };
}

export async function buscarMovimientoPorId(
  perfilId: string,
  id: string,
): Promise<Movimiento | null> {
  const { data, error } = await supabase()
    .from("movimientos")
    .select("*")
    .eq("perfil_id", perfilId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? filaAMovimiento(data) : null;
}

export async function borrarMovimiento(perfilId: string, id: string): Promise<void> {
  const { error } = await supabase()
    .from("movimientos")
    .delete()
    .eq("perfil_id", perfilId)
    .eq("id", id);
  if (error) throw error;
}

/** Corrige la categoría de un movimiento (ver docs/specs/2026-08-10-reclasificar-categoria-gasto.md). */
export async function actualizarCategoriaMovimiento(
  perfilId: string,
  id: string,
  categoria: string,
  categoriaEmoji: string,
): Promise<void> {
  const { error } = await supabase()
    .from("movimientos")
    .update({ categoria, categoria_emoji: categoriaEmoji })
    .eq("perfil_id", perfilId)
    .eq("id", id);
  if (error) throw error;
}

/** Categorías creadas a mano por el usuario (además de las 6 del heurístico base), sin duplicar por nombre. */
export async function listarCategoriasPersonalizadas(
  perfilId: string,
): Promise<{ nombre: string; emoji: string }[]> {
  const { data, error } = await supabase()
    .from("movimientos")
    .select("categoria, categoria_emoji")
    .eq("perfil_id", perfilId)
    .not("categoria", "is", null);
  if (error) throw error;

  const vistas = new Map<string, { nombre: string; emoji: string }>();
  for (const fila of data ?? []) {
    const nombre = fila.categoria as string;
    const clave = nombre.toLowerCase();
    if (!vistas.has(clave)) {
      vistas.set(clave, { nombre, emoji: (fila.categoria_emoji as string | null) ?? "🏷️" });
    }
  }
  return [...vistas.values()];
}

// Sobreescribe todos los movimientos del perfil (borrar + insertar). Usado
// por el script de migración; ninguna ruta la llama hoy (usan fusionarGastos).
export async function guardarGastos(perfilId: string, gastos: GastosStore): Promise<void> {
  const { error: errDel } = await supabase().from("movimientos").delete().eq("perfil_id", perfilId);
  if (errDel) throw errDel;
  const filas = gastos.movimientos.map((m) => movimientoAFila(perfilId, m));
  if (filas.length === 0) return;
  const { error } = await supabase().from("movimientos").insert(filas);
  if (error) throw error;
}

/**
 * Inserta solo los movimientos nuevos (evitando duplicados por id) sin
 * reescribir toda la tabla — a diferencia de categorías/cuentas/gastos
 * fijos, el volumen de movimientos crece con el tiempo (sync de correos).
 * Devuelve cuántos se agregaron realmente.
 */
export async function fusionarGastos(perfilId: string, nuevos: Movimiento[]): Promise<number> {
  if (nuevos.length === 0) return 0;
  const { data, error } = await supabase()
    .from("movimientos")
    .select("id")
    .eq("perfil_id", perfilId)
    .in(
      "id",
      nuevos.map((m) => m.id),
    );
  if (error) throw error;
  const existentes = new Set((data ?? []).map((f) => f.id));

  // Descartar también los que ya están cubiertos por un gasto fijo (mismo
  // criterio de nombre que asegurarGastoFijo), para no contarlos dos veces
  // cuando esa suscripción se vuelve a detectar el próximo mes.
  const { gastosFijos } = await leerGastosFijos(perfilId);
  const nombresFijos = new Set(gastosFijos.map((g) => g.nombre.trim().toLowerCase()));

  const aAgregar = nuevos.filter(
    (m) => !existentes.has(m.id) && !nombresFijos.has((m.descripcion ?? "").trim().toLowerCase()),
  );
  if (aAgregar.length === 0) return 0;
  const { error: errIns } = await supabase()
    .from("movimientos")
    .insert(aAgregar.map((m) => movimientoAFila(perfilId, m)));
  if (errIns) throw errIns;
  return aAgregar.length;
}

// ----- Cuentas de ahorro/inversión -----------------------------------------

function filaACuenta(fila: FilaCuenta): Cuenta {
  return {
    tipo: fila.tipo,
    nombre: fila.nombre,
    saldoBase: fila.saldo_base,
    actualizadoEn: fila.actualizado_en,
  };
}

function cuentaAFila(perfilId: string, c: Cuenta): FilaCuenta {
  return {
    perfil_id: perfilId,
    tipo: c.tipo,
    nombre: c.nombre,
    saldo_base: c.saldoBase,
    actualizado_en: c.actualizadoEn,
  };
}

export async function leerCuentas(perfilId: string): Promise<CuentasStore> {
  const { data, error } = await supabase().from("cuentas").select("*").eq("perfil_id", perfilId);
  if (error) throw error;
  return { cuentas: (data ?? []).map(filaACuenta) };
}

// Máximo una fila por (perfil_id, tipo): upsert alcanza, no hace falta borrar.
export async function guardarCuentas(perfilId: string, cuentas: CuentasStore): Promise<void> {
  const filas = cuentas.cuentas.map((c) => cuentaAFila(perfilId, c));
  if (filas.length === 0) return;
  const { error } = await supabase().from("cuentas").upsert(filas, { onConflict: "perfil_id,tipo" });
  if (error) throw error;
}

export async function actualizarCuentas(
  perfilId: string,
  mutar: (actual: CuentasStore) => CuentasStore,
): Promise<CuentasStore> {
  const actual = await leerCuentas(perfilId);
  const nuevo = mutar(actual);
  await guardarCuentas(perfilId, nuevo);
  return nuevo;
}

// ----- Gastos fijos ---------------------------------------------------------

function filaAGastoFijo(fila: FilaGastoFijo): GastoFijo {
  return { id: fila.id, nombre: fila.nombre, monto: fila.monto, creadoEn: fila.creado_en };
}

function gastoFijoAFila(perfilId: string, g: GastoFijo): FilaGastoFijo {
  return { id: g.id, perfil_id: perfilId, nombre: g.nombre, monto: g.monto, creado_en: g.creadoEn };
}

export async function leerGastosFijos(perfilId: string): Promise<GastosFijosStore> {
  const { data, error } = await supabase()
    .from("gastos_fijos")
    .select("*")
    .eq("perfil_id", perfilId);
  if (error) throw error;
  return { gastosFijos: (data ?? []).map(filaAGastoFijo) };
}

export async function guardarGastosFijos(perfilId: string, store: GastosFijosStore): Promise<void> {
  const { error: errDel } = await supabase().from("gastos_fijos").delete().eq("perfil_id", perfilId);
  if (errDel) throw errDel;
  const filas = store.gastosFijos.map((g) => gastoFijoAFila(perfilId, g));
  if (filas.length === 0) return;
  const { error } = await supabase().from("gastos_fijos").insert(filas);
  if (error) throw error;
}

export async function actualizarGastosFijos(
  perfilId: string,
  mutar: (actual: GastosFijosStore) => GastosFijosStore,
): Promise<GastosFijosStore> {
  const actual = await leerGastosFijos(perfilId);
  const nuevo = mutar(actual);
  await guardarGastosFijos(perfilId, nuevo);
  return nuevo;
}

/**
 * Busca un gasto fijo por nombre (sin importar mayúsculas/minúsculas) y lo
 * devuelve tal cual si ya existe; si no, crea uno nuevo con ese nombre y
 * monto. Usado al reclasificar un movimiento detectado como gasto fijo (ver
 * docs/specs/2026-07-30-reclasificar-gasto-a-fijo.md) — nunca duplica un
 * gasto fijo que ya exista con el mismo nombre.
 */
export async function asegurarGastoFijo(
  perfilId: string,
  nombre: string,
  monto: number,
): Promise<GastoFijo> {
  const { gastosFijos } = await leerGastosFijos(perfilId);
  const normalizado = nombre.trim().toLowerCase();
  const existente = gastosFijos.find((g) => g.nombre.trim().toLowerCase() === normalizado);
  if (existente) return existente;

  const nuevo: GastoFijo = {
    id: `fijo-${Date.now()}`,
    nombre: nombre.trim(),
    monto,
    creadoEn: new Date().toISOString(),
  };
  await actualizarGastosFijos(perfilId, (store) => {
    store.gastosFijos.push(nuevo);
    return store;
  });
  return nuevo;
}

// ----- Token OAuth de Gmail (uno por perfil) --------------------------------

function filaAGmailToken(fila: FilaGmailToken): Credentials {
  return {
    access_token: fila.access_token,
    refresh_token: fila.refresh_token ?? undefined,
    scope: fila.scope ?? undefined,
    token_type: fila.token_type ?? undefined,
    expiry_date: fila.expiry_date ?? undefined,
  };
}

function gmailTokenAFila(perfilId: string, tokens: Credentials): FilaGmailToken {
  if (!tokens.access_token) {
    throw new Error("El token de Gmail no trae access_token");
  }
  return {
    perfil_id: perfilId,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token ?? null,
    scope: tokens.scope ?? null,
    token_type: tokens.token_type ?? null,
    expiry_date: tokens.expiry_date ?? null,
    actualizado_en: new Date().toISOString(),
  };
}

export async function leerGmailToken(perfilId: string): Promise<Credentials | null> {
  const { data, error } = await supabase()
    .from("gmail_tokens")
    .select("*")
    .eq("perfil_id", perfilId)
    .maybeSingle();
  if (error) throw error;
  return data ? filaAGmailToken(data) : null;
}

export async function guardarGmailToken(perfilId: string, tokens: Credentials): Promise<void> {
  const fila = gmailTokenAFila(perfilId, tokens);
  const { error } = await supabase()
    .from("gmail_tokens")
    .upsert(fila, { onConflict: "perfil_id" });
  if (error) throw error;
}

/**
 * Todos los perfiles que ya conectaron Gmail (una fila por perfil en
 * gmail_tokens). A diferencia del resto de las funciones de este archivo,
 * no recibe un perfilId: la usa el cron de sincronización automática (ver
 * docs/specs/2026-08-02-sincronizacion-automatica-gmail.md), que necesita
 * ver todos los perfiles, no uno solo.
 */
export async function listarPerfilesConGmailConectado(): Promise<string[]> {
  const { data, error } = await supabase().from("gmail_tokens").select("perfil_id");
  if (error) throw error;
  return (data ?? []).map((f) => f.perfil_id);
}

/** Borra el token guardado del perfil (se llama cuando Google lo reporta expirado/revocado). */
export async function eliminarGmailToken(perfilId: string): Promise<void> {
  const { error } = await supabase().from("gmail_tokens").delete().eq("perfil_id", perfilId);
  if (error) throw error;
}
