"use client";

import { useState } from "react";
import { agruparGastosPorCategoria } from "@/lib/categorias-gasto";
import { formatCOP } from "@/lib/format";
import type { Movimiento } from "@/lib/types";

const FUENTE_LABEL: Record<string, string> = {
  davivienda: "Davivienda",
  bancolombia: "Bancolombia",
  nu: "Nu",
  happi: "Happi",
};

// Gastos del mes agrupados por categoría, cada una expandible para ver los
// movimientos individuales que la componen.
export default function MovimientosPorCategoria({ gastos }: { gastos: Movimiento[] }) {
  const categorias = agruparGastosPorCategoria(gastos);
  const [abierta, setAbierta] = useState<string | null>(null);

  if (categorias.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface p-6">
        <p className="text-sm text-muted">Aún no hay gastos este mes.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {categorias.map((c) => {
        const abiertaAhora = abierta === c.nombre;
        const movimientos = [...c.movimientos].sort((a, b) => b.fecha.localeCompare(a.fecha));
        return (
          <section
            key={c.nombre}
            className="overflow-hidden rounded-card border border-line bg-surface"
          >
            <button
              onClick={() => setAbierta(abiertaAhora ? null : c.nombre)}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <span className="flex items-center gap-2 font-medium">
                <span className="text-base">{c.emoji}</span>
                {c.nombre}
                <span className="text-xs text-muted">
                  · {c.count} {c.count === 1 ? "compra" : "compras"}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-data font-semibold tabular-nums">{formatCOP(c.total)}</span>
                <span className="text-muted">{abiertaAhora ? "▲" : "▼"}</span>
              </span>
            </button>

            {abiertaAhora && (
              <ul className="divide-y divide-line border-t border-line">
                {movimientos.map((m) => (
                  <li key={m.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <div className="font-medium text-ink">{m.descripcion || "Movimiento"}</div>
                      <div className="text-xs text-muted">
                        {m.fecha} · {FUENTE_LABEL[m.fuente] ?? m.fuente}
                      </div>
                    </div>
                    <div className="font-data font-semibold tabular-nums">{formatCOP(m.monto)}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
