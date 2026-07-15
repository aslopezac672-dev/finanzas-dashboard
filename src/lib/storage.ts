// Capa de almacenamiento: los perfiles (identidad para login/signup) viven
// en Supabase (tabla "perfiles"); los datos financieros (config/categorias/
// gastos) siguen aislados por perfil en archivos JSON locales, en
// data/perfiles/<perfilId>/*.json (ver docs/plans/2026-07-12-migracion-supabase.md
// para el porqué de este alcance parcial). Este módulo es SOLO de servidor
// (usa fs y la service role key de Supabase). No importar desde componentes
// cliente.
import "server-only";
import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { supabase, type FilaPerfil } from "./supabase";
import type { ConfigStore, CategoriasStore, GastosStore, CuentasStore, Perfil } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const PERFILES_DIR = path.join(DATA_DIR, "perfiles");

const ARCHIVOS = {
  config: "config.json",
  categorias: "categorias.json",
  gastos: "gastos.json",
  cuentas: "cuentas.json",
} as const;

// ----- Semillas por defecto (datos de ejemplo, editables) -------------------

const CONFIG_DEFAULT: ConfigStore = {
  meses: {},
};

const CATEGORIAS_DEFAULT: CategoriasStore = {
  inversiones: [],
  ahorros: [],
};

const GASTOS_DEFAULT: GastosStore = {
  movimientos: [],
};

const CUENTAS_DEFAULT: CuentasStore = {
  cuentas: [],
};

// ----- Utilidades genéricas -------------------------------------------------

// Cola de operaciones por archivo: dos tarjetas del dashboard (ingreso y
// presupuesto) pueden guardar casi al mismo tiempo sobre el mismo config.json;
// sin esto, un lector puede toparse con una escritura a medio terminar
// ("Unexpected end of JSON input") o pisar el cambio del otro.
const colasPorArchivo = new Map<string, Promise<unknown>>();

function conBloqueo<T>(ruta: string, tarea: () => Promise<T>): Promise<T> {
  const previa = (colasPorArchivo.get(ruta) as Promise<unknown> | undefined) ?? Promise.resolve();
  const resultado = previa.then(tarea, tarea);
  colasPorArchivo.set(
    ruta,
    resultado.then(
      () => undefined,
      () => undefined,
    ),
  );
  return resultado;
}

async function leerJSONSinBloqueo<T>(ruta: string, porDefecto: T): Promise<T> {
  await fs.mkdir(path.dirname(ruta), { recursive: true });
  try {
    const raw = await fs.readFile(ruta, "utf-8");
    return JSON.parse(raw) as T;
  } catch (err: unknown) {
    // Si no existe, lo creamos con la semilla.
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      await escribirJSONSinBloqueo(ruta, porDefecto);
      return porDefecto;
    }
    throw err;
  }
}

// Escritura atómica: escribe en un archivo temporal y lo renombra encima del
// destino. El rename es atómico, así que un lector nunca ve un archivo a
// medio escribir (o ve el contenido viejo completo, o el nuevo completo).
async function escribirJSONSinBloqueo<T>(ruta: string, datos: T): Promise<void> {
  await fs.mkdir(path.dirname(ruta), { recursive: true });
  const tmp = `${ruta}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(datos, null, 2), "utf-8");
  await fs.rename(tmp, ruta);
}

function leerJSON<T>(ruta: string, porDefecto: T): Promise<T> {
  return conBloqueo(ruta, () => leerJSONSinBloqueo(ruta, porDefecto));
}

function escribirJSON<T>(ruta: string, datos: T): Promise<void> {
  return conBloqueo(ruta, () => escribirJSONSinBloqueo(ruta, datos));
}

/**
 * Lee, modifica y guarda un JSON como una sola operación atómica (misma cola
 * que leerJSON/escribirJSON), para evitar que dos guardados concurrentes se
 * pisen entre sí (lost update).
 */
function actualizarJSON<T>(ruta: string, porDefecto: T, mutar: (actual: T) => T): Promise<T> {
  return conBloqueo(ruta, async () => {
    const actual = await leerJSONSinBloqueo(ruta, porDefecto);
    const nuevo = mutar(actual);
    await escribirJSONSinBloqueo(ruta, nuevo);
    return nuevo;
  });
}

function perfilDir(perfilId: string): string {
  return path.join(PERFILES_DIR, perfilId);
}

// ----- Perfiles (cuentas, en Supabase) ---------------------------------------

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

/**
 * Crea un perfil nuevo (cuenta) en Supabase. La carpeta de datos financieros
 * del perfil (data/perfiles/<id>/) no hace falta inicializarla acá: las
 * funciones de config/categorías/gastos la crean solas la primera vez que
 * leen o escriben (ver leerJSON).
 */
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

// ----- Datos financieros por perfil -----------------------------------------

export function leerConfig(perfilId: string) {
  return leerJSON<ConfigStore>(path.join(perfilDir(perfilId), ARCHIVOS.config), CONFIG_DEFAULT);
}

export function guardarConfig(perfilId: string, config: ConfigStore) {
  return escribirJSON(path.join(perfilDir(perfilId), ARCHIVOS.config), config);
}

/** Lee + modifica + guarda config.json como una sola operación atómica. */
export function actualizarConfig(
  perfilId: string,
  mutar: (actual: ConfigStore) => ConfigStore,
): Promise<ConfigStore> {
  return actualizarJSON(path.join(perfilDir(perfilId), ARCHIVOS.config), CONFIG_DEFAULT, mutar);
}

export function leerCategorias(perfilId: string) {
  return leerJSON<CategoriasStore>(
    path.join(perfilDir(perfilId), ARCHIVOS.categorias),
    CATEGORIAS_DEFAULT,
  );
}

export function guardarCategorias(perfilId: string, cats: CategoriasStore) {
  return escribirJSON(path.join(perfilDir(perfilId), ARCHIVOS.categorias), cats);
}

/** Lee + modifica + guarda categorias.json como una sola operación atómica. */
export function actualizarCategorias(
  perfilId: string,
  mutar: (actual: CategoriasStore) => CategoriasStore,
): Promise<CategoriasStore> {
  return actualizarJSON(
    path.join(perfilDir(perfilId), ARCHIVOS.categorias),
    CATEGORIAS_DEFAULT,
    mutar,
  );
}

export function leerGastos(perfilId: string) {
  return leerJSON<GastosStore>(path.join(perfilDir(perfilId), ARCHIVOS.gastos), GASTOS_DEFAULT);
}

export function guardarGastos(perfilId: string, gastos: GastosStore) {
  return escribirJSON(path.join(perfilDir(perfilId), ARCHIVOS.gastos), gastos);
}

export function leerCuentas(perfilId: string) {
  return leerJSON<CuentasStore>(path.join(perfilDir(perfilId), ARCHIVOS.cuentas), CUENTAS_DEFAULT);
}

export function guardarCuentas(perfilId: string, cuentas: CuentasStore) {
  return escribirJSON(path.join(perfilDir(perfilId), ARCHIVOS.cuentas), cuentas);
}

/** Lee + modifica + guarda cuentas.json como una sola operación atómica. */
export function actualizarCuentas(
  perfilId: string,
  mutar: (actual: CuentasStore) => CuentasStore,
): Promise<CuentasStore> {
  return actualizarJSON(path.join(perfilDir(perfilId), ARCHIVOS.cuentas), CUENTAS_DEFAULT, mutar);
}

/**
 * Fusiona movimientos nuevos con los existentes evitando duplicados por id.
 * Devuelve cuántos se agregaron realmente.
 */
export async function fusionarGastos(
  perfilId: string,
  nuevos: GastosStore["movimientos"],
): Promise<number> {
  let agregados = 0;
  await actualizarJSON(
    path.join(perfilDir(perfilId), ARCHIVOS.gastos),
    GASTOS_DEFAULT,
    (store) => {
      const existentes = new Set(store.movimientos.map((m) => m.id));
      const aAgregar = nuevos.filter((m) => !existentes.has(m.id));
      agregados = aAgregar.length;
      if (aAgregar.length > 0) store.movimientos.push(...aAgregar);
      return store;
    },
  );
  return agregados;
}
