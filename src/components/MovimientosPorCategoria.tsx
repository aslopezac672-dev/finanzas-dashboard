"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { agruparGastosPorCategoria } from "@/lib/categorias-gasto";
import { formatCOP } from "@/lib/format";
import type { Movimiento } from "@/lib/types";
import Alert from "./ui/Alert";

const FUENTE_LABEL: Record<string, string> = {
  davivienda: "Davivienda",
  bancolombia: "Bancolombia",
  nu: "Nu",
  happi: "Happi",
};

// Gastos del mes agrupados por categoría, cada una expandible para ver los
// movimientos individuales que la componen. Cada movimiento se puede
// reclasificar como gasto fijo (ver docs/specs/2026-07-30-reclasificar-gasto-a-fijo.md).
export default function MovimientosPorCategoria({ gastos }: { gastos: Movimiento[] }) {
  const router = useRouter();
  const categorias = agruparGastosPorCategoria(gastos);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function marcarComoFijo(id: string) {
    setProcesandoId(id);
    setError(null);
    try {
      const res = await fetch("/api/movimientos/marcar-fijo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo marcar como gasto fijo");
        return;
      }
      router.refresh();
    } catch {
      setError("No se pudo marcar como gasto fijo. Intenta de nuevo.");
    } finally {
      setProcesandoId(null);
    }
  }

  if (categorias.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface p-6">
        <p className="text-sm text-muted">Aún no hay gastos este mes.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && <Alert tone="negative">{error}</Alert>}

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
                  <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div>
                      <div className="font-medium text-ink">{m.descripcion || "Movimiento"}</div>
                      <div className="text-xs text-muted">
                        {m.fecha} · {FUENTE_LABEL[m.fuente] ?? m.fuente}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-data font-semibold tabular-nums">
                        {formatCOP(m.monto)}
                      </span>
                      <button
                        onClick={() => marcarComoFijo(m.id)}
                        disabled={procesandoId === m.id}
                        className="whitespace-nowrap text-xs font-medium text-muted hover:text-ink disabled:opacity-50"
                      >
                        {procesandoId === m.id ? "Marcando…" : "Marcar como gasto fijo"}
                      </button>
                    </div>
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
