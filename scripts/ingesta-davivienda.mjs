// Ingesta de gastos de Davivienda hacia la tabla "movimientos" de Supabase.
//
// Modelo (ver CLAUDE.md, "Enfoque elegido"): la app NO se conecta a Gmail.
// Claude lee los correos con el conector de Gmail y los deja en
// data/correos-davivienda.json; este script los parsea y los inserta
// (deduplicados por id) en la tabla "movimientos" de Supabase para el
// perfil indicado — eso es lo que lee el dashboard para ese perfil.
//
// La lógica de parseo está espejada en src/lib/google/parsers/davivienda.ts.
// Si cambia el formato del correo, actualizar AMBOS.
//
// Uso:  node scripts/ingesta-davivienda.mjs <perfilId>
// El <perfilId> es el "id" del perfil (ver tabla "perfiles" en Supabase).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const ENTRADA = path.join(DATA_DIR, "correos-davivienda.json");

const perfilId = process.argv[2];
if (!perfilId) {
  console.error(
    "Falta el perfilId. Uso: node scripts/ingesta-davivienda.mjs <perfilId>\n" +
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

/** "7,900" -> 7900 ; en estos correos la coma es separador de miles. */
function parseMontoDavivienda(texto) {
  const limpio = String(texto).replace(/[^\d]/g, "");
  if (!limpio) return null;
  const n = parseInt(limpio, 10);
  return Number.isFinite(n) ? n : null;
}

/** Extrae un Movimiento (gasto) de un correo, o null si no aplica. */
function extraerDavivienda(correo) {
  const t = correo.texto ?? "";

  if (!/se ha registrado el siguiente movimiento/i.test(t)) return null; // aviso/hold
  if (!/Respuesta:\s*Aprobado/i.test(t)) return null; // declinada u otra

  const mMonto = t.match(/Valor\s+Transacci[oó]n:\s*([\d.,]+)/i);
  if (!mMonto) return null;
  const monto = parseMontoDavivienda(mMonto[1]);
  if (monto == null || monto <= 0) return null;

  const mFecha = t.match(/Fecha:\s*(\d{4})\/(\d{2})\/(\d{2})/);
  const fecha = mFecha ? `${mFecha[1]}-${mFecha[2]}-${mFecha[3]}` : correo.fecha;

  const mLugar = t.match(/Lugar de Transacci[oó]n:\s*(.+)/i);
  const descripcion = mLugar ? mLugar[1].trim() : correo.asunto;

  return { id: correo.id, fuente: "davivienda", rol: "gasto", monto, descripcion, fecha };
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

  const raw = JSON.parse(await readFile(ENTRADA, "utf-8"));
  const correos = raw.correos ?? [];

  const movimientos = [];
  let descartados = 0;
  for (const c of correos) {
    const m = extraerDavivienda(c);
    if (m) movimientos.push(m);
    else descartados++;
  }

  // Dedupe por id contra lo que ya existe en Supabase para este perfil.
  let nuevos = movimientos;
  if (movimientos.length > 0) {
    const { data: existentes, error: errSel } = await supabase
      .from("movimientos")
      .select("id")
      .eq("perfil_id", perfilId)
      .in(
        "id",
        movimientos.map((m) => m.id),
      );
    if (errSel) throw errSel;
    const idsExistentes = new Set((existentes ?? []).map((f) => f.id));
    nuevos = movimientos.filter((m) => !idsExistentes.has(m.id));
  }

  if (nuevos.length > 0) {
    const { error: errIns } = await supabase.from("movimientos").insert(
      nuevos.map((m) => ({
        id: m.id,
        perfil_id: perfilId,
        fuente: m.fuente,
        rol: m.rol,
        monto: m.monto,
        descripcion: m.descripcion ?? null,
        fecha: m.fecha,
      })),
    );
    if (errIns) throw errIns;
  }

  const total = movimientos.reduce((a, m) => a + m.monto, 0);
  console.log(`Correos leídos:      ${correos.length}`);
  console.log(`Gastos detectados:   ${movimientos.length} (descartados: ${descartados})`);
  console.log(`Nuevos agregados:    ${nuevos.length}`);
  console.log(`Suma gastos parseados: $${total.toLocaleString("es-CO")}`);
}

main().catch((e) => {
  console.error("Error en la ingesta:", e);
  process.exit(1);
});
