// Ingesta de gastos de Davivienda hacia data/perfiles/<perfilId>/gastos.json.
//
// Modelo (ver CLAUDE.md, "Enfoque elegido"): la app NO se conecta a Gmail.
// Claude lee los correos con el conector de Gmail y los deja en
// data/correos-davivienda.json; este script los parsea y los fusiona en
// el gastos.json del perfil indicado (formato GastosStore), que es lo que
// lee el dashboard para ese perfil.
//
// La lógica de parseo está espejada en src/lib/google/parsers/davivienda.ts.
// Si cambia el formato del correo, actualizar AMBOS.
//
// Uso:  node scripts/ingesta-davivienda.mjs <perfilId>
// El <perfilId> es el "id" del perfil en data/perfiles.json.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "data");
const ENTRADA = path.join(DATA_DIR, "correos-davivienda.json");

const perfilId = process.argv[2];
if (!perfilId) {
  console.error(
    "Falta el perfilId. Uso: node scripts/ingesta-davivienda.mjs <perfilId>\n" +
      "Buscá el id del perfil en data/perfiles.json.",
  );
  process.exit(1);
}

const SALIDA = path.join(DATA_DIR, "perfiles", perfilId, "gastos.json");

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
  const raw = JSON.parse(await readFile(ENTRADA, "utf-8"));
  const correos = raw.correos ?? [];

  const movimientos = [];
  let descartados = 0;
  for (const c of correos) {
    const m = extraerDavivienda(c);
    if (m) movimientos.push(m);
    else descartados++;
  }

  // Fusionar con lo ya existente, dedupe por id.
  let store = { movimientos: [] };
  try {
    store = JSON.parse(await readFile(SALIDA, "utf-8"));
  } catch {
    /* no existe todavía */
  }
  const existentes = new Set(store.movimientos.map((m) => m.id));
  const nuevos = movimientos.filter((m) => !existentes.has(m.id));
  store.movimientos.push(...nuevos);

  await mkdir(path.dirname(SALIDA), { recursive: true });
  await writeFile(SALIDA, JSON.stringify(store, null, 2), "utf-8");

  const total = movimientos.reduce((a, m) => a + m.monto, 0);
  console.log(`Correos leídos:      ${correos.length}`);
  console.log(`Gastos detectados:   ${movimientos.length} (descartados: ${descartados})`);
  console.log(`Nuevos agregados:    ${nuevos.length}`);
  console.log(`Total en el archivo: ${store.movimientos.length} movimientos`);
  console.log(`Suma gastos parseados: $${total.toLocaleString("es-CO")}`);
}

main().catch((e) => {
  console.error("Error en la ingesta:", e);
  process.exit(1);
});
