"use client";

import { formatCOP } from "@/lib/format";
import { agruparGastosPorCategoria } from "@/lib/categorias-gasto";
import type { ResumenMensual } from "@/lib/types";

// Agrupa los gastos del mes por categoría (derivada del comercio) y los muestra
// ordenados por monto, con una barra proporcional.
export default function GastosPorCategoria({ resumen }: { resumen: ResumenMensual }) {
  const cats = agruparGastosPorCategoria(resumen.gastos);
  const max = cats[0]?.total ?? 1;

  return (
    <section className="rounded-card bg-surface p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-xl font-bold">Gastos por categoría</h2>
        <span className="text-sm text-muted">Este mes</span>
      </div>

      {cats.length === 0 ? (
        <p className="text-sm text-muted">Aún no hay gastos este mes.</p>
      ) : (
        <ul className="space-y-4">
          {cats.map((c) => (
            <li key={c.nombre}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <span className="text-base">{c.emoji}</span>
                  {c.nombre}
                  <span className="text-xs text-muted">
                    · {c.count} {c.count === 1 ? "compra" : "compras"}
                  </span>
                </span>
                <span className="font-data font-semibold tabular-nums">{formatCOP(c.total)}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-pill bg-paper-200">
                <div
                  className="h-full rounded-pill bg-lime-500"
                  style={{ width: `${Math.max(4, (c.total / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
