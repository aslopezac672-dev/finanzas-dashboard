// Migra los datos financieros existentes de un perfil (config, categorías,
// gastos, cuentas, gastos fijos) desde los JSON locales hacia las tablas de
// Supabase (ver docs/plans/2026-07-24-migracion-completa-supabase.md).
// Se corre una sola vez, a mano, por perfil. No borra ni modifica los JSON
// originales (si algo falla a mitad de camino, se puede reintentar sin
// riesgo de pérdida de datos).
//
// Uso:  node scripts/migrar-datos-supabase.mjs <perfilId>
// El <perfilId> es el "id" del perfil (ver tabla "perfiles" en Supabase).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");

const perfilId = process.argv[2];
if (!perfilId) {
  console.error(
    "Falta el perfilId. Uso: node scripts/migrar-datos-supabase.mjs <perfilId>\n" +
      'Buscá el id en la tabla "perfiles" de Supabase.',
  );
  process.exit(1);
}

/** Lee .env.local a mano (sin dependencia de dotenv). */
async function cargarEnvLocal() {
  const raw = await readFile(path.join(ROOT, ".env.local"), "utf-8");
  for (const linea of raw.split("\n")) {
    const l = linea.trim();
    if (!l || l.startsWith("#")) continue;
    const idx = l.indexOf("=");
    if (idx === -1) continue;
    const clave = l.slice(0, idx).trim();
    const valor = l.slice(idx + 1).trim();
    if (!(clave in process.env)) process.env[clave] = valor;
  }
}

async function leerJSON(ruta, porDefecto) {
  try {
    return JSON.parse(await readFile(ruta, "utf-8"));
  } catch (err) {
    if (err.code === "ENOENT") return porDefecto;
    throw err;
  }
}

async function main() {
  await cargarEnvLocal();
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    console.error("Faltan SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env.local");
    process.exit(1);
  }
  const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false } });

  const dir = path.join(DATA_DIR, "perfiles", perfilId);
  const config = await leerJSON(path.join(dir, "config.json"), { meses: {} });
  const categorias = await leerJSON(path.join(dir, "categorias.json"), {
    inversiones: [],
    ahorros: [],
  });
  const gastos = await leerJSON(path.join(dir, "gastos.json"), { movimientos: [] });
  const cuentas = await leerJSON(path.join(dir, "cuentas.json"), { cuentas: [] });
  const gastosFijos = await leerJSON(path.join(dir, "gastos-fijos.json"), { gastosFijos: [] });

  // Config mensual
  const filasConfig = Object.entries(config.meses).map(([mes, cfg]) => ({
    perfil_id: perfilId,
    mes,
    ingreso: cfg.ingreso ?? 0,
    inversion_definida: cfg.inversionDefinida ?? 0,
    ahorro_pct: cfg.ahorroPct ?? 10,
    inversion_pct: cfg.inversionPct ?? 10,
    presupuesto: cfg.presupuesto ?? 0,
  }));
  if (filasConfig.length > 0) {
    const { error } = await supabase
      .from("config_mensual")
      .upsert(filasConfig, { onConflict: "perfil_id,mes" });
    if (error) throw error;
  }
  console.log(`config_mensual: ${filasConfig.length} fila(s)`);

  // Categorías
  const filasCategorias = [
    ...categorias.inversiones.map((c) => ({
      id: c.id,
      perfil_id: perfilId,
      tipo: "inversion",
      etiqueta: c.etiqueta,
      monto: c.monto,
      fecha: c.fecha,
    })),
    ...categorias.ahorros.map((c) => ({
      id: c.id,
      perfil_id: perfilId,
      tipo: "ahorro",
      etiqueta: c.etiqueta,
      monto: c.monto,
      fecha: c.fecha,
    })),
  ];
  if (filasCategorias.length > 0) {
    const { error } = await supabase.from("categorias").upsert(filasCategorias, { onConflict: "id" });
    if (error) throw error;
  }
  console.log(`categorias: ${filasCategorias.length} fila(s)`);

  // Movimientos / gastos
  const filasGastos = gastos.movimientos.map((m) => ({
    id: m.id,
    perfil_id: perfilId,
    fuente: m.fuente,
    rol: m.rol,
    monto: m.monto,
    descripcion: m.descripcion ?? null,
    fecha: m.fecha,
  }));
  if (filasGastos.length > 0) {
    const { error } = await supabase.from("movimientos").upsert(filasGastos, { onConflict: "id" });
    if (error) throw error;
  }
  console.log(`movimientos: ${filasGastos.length} fila(s)`);

  // Cuentas
  const filasCuentas = cuentas.cuentas.map((c) => ({
    perfil_id: perfilId,
    tipo: c.tipo,
    nombre: c.nombre,
    saldo_base: c.saldoBase,
    actualizado_en: c.actualizadoEn,
  }));
  if (filasCuentas.length > 0) {
    const { error } = await supabase
      .from("cuentas")
      .upsert(filasCuentas, { onConflict: "perfil_id,tipo" });
    if (error) throw error;
  }
  console.log(`cuentas: ${filasCuentas.length} fila(s)`);

  // Gastos fijos
  const filasGastosFijos = gastosFijos.gastosFijos.map((g) => ({
    id: g.id,
    perfil_id: perfilId,
    nombre: g.nombre,
    monto: g.monto,
    creado_en: g.creadoEn,
  }));
  if (filasGastosFijos.length > 0) {
    const { error } = await supabase
      .from("gastos_fijos")
      .upsert(filasGastosFijos, { onConflict: "id" });
    if (error) throw error;
  }
  console.log(`gastos_fijos: ${filasGastosFijos.length} fila(s)`);

  console.log("Migración completa.");
}

main().catch((e) => {
  console.error("Error en la migración:", e);
  process.exit(1);
});
