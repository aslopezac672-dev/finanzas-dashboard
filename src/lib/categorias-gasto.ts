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

export function categoriaDeComercio(descripcion?: string): CategoriaGasto {
  const d = descripcion ?? "";
  for (const r of REGLAS) if (r.patron.test(d)) return r.cat;
  return OTROS;
}

/** Agrupa gastos por categoría (derivada del comercio), ordenados por monto descendente. */
export function agruparGastosPorCategoria(gastos: Movimiento[]): CategoriaAgrupada[] {
  const mapa = new Map<string, CategoriaAgrupada>();
  for (const g of gastos) {
    const { nombre, emoji } = categoriaDeComercio(g.descripcion);
    const prev = mapa.get(nombre) ?? { nombre, emoji, total: 0, count: 0, movimientos: [] };
    prev.total += g.monto;
    prev.count += 1;
    prev.movimientos.push(g);
    mapa.set(nombre, prev);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}
