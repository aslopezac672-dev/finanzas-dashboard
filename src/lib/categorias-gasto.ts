// Clasifica el "Lugar de Transacción" (comercio) de un gasto en una categoría
// legible, por palabras clave. Es heurístico y editable: si aparece un comercio
// nuevo que no matchea, cae en "Otros".
import type { Movimiento } from "./types";

export interface CategoriaGasto {
  nombre: string;
  emoji: string;
}

export interface CategoriaAgrupada extends CategoriaGasto {
  total: number;
  count: number;
  movimientos: Movimiento[];
}

const REGLAS: { patron: RegExp; cat: CategoriaGasto }[] = [
  { patron: /uber|didi|cabify|taxi|beat/i, cat: { nombre: "Transporte", emoji: "🚕" } },
  {
    patron: /crepes|waffles|juan valdez|corral|camhi|bistro|flambee|restaurante|burger|pizza|starbucks|mcdonald/i,
    cat: { nombre: "Restaurantes", emoji: "🍔" },
  },
  {
    patron: /farmatodo|oxxo|novaventa|d1|ara|exito|éxito|carulla|jumbo|olimpica|olímpica|supermercado|mercado/i,
    cat: { nombre: "Mercado", emoji: "🛒" },
  },
  {
    patron: /anthropic|google|claude|netflix|spotify|openai|microsoft|apple|disney|amazon|suscrip/i,
    cat: { nombre: "Suscripciones", emoji: "💳" },
  },
  { patron: /punto blanco|zara|arturo calle|koaj|ropa|falabella/i, cat: { nombre: "Ropa", emoji: "👕" } },
  { patron: /inversiones angeles|angeles/i, cat: { nombre: "Otros", emoji: "🧾" } },
];

const OTROS: CategoriaGasto = { nombre: "Otros", emoji: "🧾" };

/**
 * Descripciones que NO identifican un comercio real: son el texto genérico
 * que usan los parsers cuando no lograron capturar el destinatario/lugar
 * real (ver "Si no se pudo capturar el nombre del destinatario..." en
 * src/lib/google/parsers/bancolombia.ts, y el fallback a correo.asunto en
 * davivienda.ts). Muchos movimientos de origen totalmente distinto comparten
 * este mismo texto, así que NUNCA deben usarse como clave de "recordar por
 * comercio" — corregir uno no puede contaminar a los demás.
 */
const DESCRIPCIONES_GENERICAS = new Set(["transferencia", "davivienda"]);

/** Las categorías del heurístico base, sin duplicar por nombre (varias reglas caen en "Otros"). */
export const CATEGORIAS_BASE: CategoriaGasto[] = [...new Map(
  [...REGLAS.map((r) => r.cat), OTROS].map((c) => [c.nombre, c]),
).values()];

export function categoriaDeComercio(descripcion?: string): CategoriaGasto {
  const d = descripcion ?? "";
  for (const r of REGLAS) if (r.patron.test(d)) return r.cat;
  return OTROS;
}

/**
 * Categoría efectiva de un movimiento, en orden de prioridad:
 * 1) corrección manual del propio movimiento, 2) corrección manual de otro
 * movimiento con la misma descripción (mapaCorregidas), 3) heurístico base.
 * Ver docs/specs/2026-08-10-reclasificar-categoria-gasto.md.
 */
function categoriaEfectiva(
  g: Movimiento,
  mapaCorregidas: Map<string, CategoriaGasto>,
): CategoriaGasto {
  if (g.categoria) return { nombre: g.categoria, emoji: g.categoriaEmoji ?? "🏷️" };
  const clave = (g.descripcion ?? "").trim().toLowerCase();
  if (clave && !DESCRIPCIONES_GENERICAS.has(clave)) {
    const corregida = mapaCorregidas.get(clave);
    if (corregida) return corregida;
  }
  return categoriaDeComercio(g.descripcion);
}

/** Agrupa gastos por categoría (corregida a mano, o derivada del comercio), ordenados por monto descendente. */
export function agruparGastosPorCategoria(gastos: Movimiento[]): CategoriaAgrupada[] {
  const mapaCorregidas = new Map<string, CategoriaGasto>();
  for (const g of gastos) {
    const clave = (g.descripcion ?? "").trim().toLowerCase();
    if (g.categoria && clave && !DESCRIPCIONES_GENERICAS.has(clave)) {
      mapaCorregidas.set(clave, { nombre: g.categoria, emoji: g.categoriaEmoji ?? "🏷️" });
    }
  }

  const mapa = new Map<string, CategoriaAgrupada>();
  for (const g of gastos) {
    const { nombre, emoji } = categoriaEfectiva(g, mapaCorregidas);
    const prev = mapa.get(nombre) ?? { nombre, emoji, total: 0, count: 0, movimientos: [] };
    prev.total += g.monto;
    prev.count += 1;
    prev.movimientos.push(g);
    mapa.set(nombre, prev);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}
