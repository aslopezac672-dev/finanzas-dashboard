"use client";

import { useState } from "react";
import { formatCOP, parseCOP } from "@/lib/format";
import type { ResumenMensual } from "@/lib/types";
import Button from "./ui/Button";
import Alert from "./ui/Alert";

// "Gastos fijos": gastos recurrentes (arriendo, suscripciones) sin fecha propia
// — se suman a gastosDelMes en cualquier mes mientras existan. Ver
// docs/specs/2026-07-23-gastos-fijos.md.
export default function GastosFijos({
  resumen,
  onResumen,
}: {
  resumen: ResumenMensual;
  onResumen: (r: ResumenMensual) => void;
}) {
  const [agregando, setAgregando] = useState(false);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [montoNuevo, setMontoNuevo] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [montoEditado, setMontoEditado] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function agregar() {
    setError(null);
    const monto = parseCOP(montoNuevo);
    if (!nombreNuevo.trim()) {
      setError("El nombre es requerido");
      return;
    }
    if (monto == null || monto <= 0) {
      setError("El valor debe ser un número mayor a 0");
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch("/api/gastos-fijos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombreNuevo.trim(), monto }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo agregar el gasto fijo");
        return;
      }
      onResumen(data.resumen as ResumenMensual);
      setNombreNuevo("");
      setMontoNuevo("");
      setAgregando(false);
    } catch {
      setError("No se pudo agregar el gasto fijo. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  async function guardarEdicion(id: string) {
    setError(null);
    const monto = parseCOP(montoEditado);
    if (monto == null || monto <= 0) {
      setError("El valor debe ser un número mayor a 0");
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch("/api/gastos-fijos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, monto }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo editar el gasto fijo");
        return;
      }
      onResumen(data.resumen as ResumenMensual);
      setEditandoId(null);
    } catch {
      setError("No se pudo editar el gasto fijo. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(id: string) {
    setError(null);
    try {
      const res = await fetch("/api/gastos-fijos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo borrar el gasto fijo");
        return;
      }
      onResumen(data.resumen as ResumenMensual);
    } catch {
      setError("No se pudo borrar el gasto fijo. Intenta de nuevo.");
    }
  }

  const inputClases =
    "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink outline-none focus:border-brand";

  return (
    <section className="rounded-card bg-surface p-6 shadow-sm">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink">Gastos fijos</h2>
          <p className="text-sm text-muted">Se suman solos cada mes</p>
        </div>
        {!agregando && (
          <Button variant="secondary" size="sm" onClick={() => setAgregando(true)}>
            + Agregar
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-4">
          <Alert tone="negative">{error}</Alert>
        </div>
      )}

      {agregando && (
        <div className="mb-4 space-y-3 rounded-card bg-bg p-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
              Nombre
            </label>
            <input
              type="text"
              value={nombreNuevo}
              onChange={(e) => setNombreNuevo(e.target.value)}
              placeholder="Arriendo"
              className={inputClases}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
              Valor (COP)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={montoNuevo}
              onChange={(e) => setMontoNuevo(e.target.value)}
              placeholder="800000"
              className={inputClases}
            />
          </div>
          <div className="flex justify-end gap-3 pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAgregando(false);
                setError(null);
              }}
            >
              Cancelar
            </Button>
            <Button variant="secondary" size="sm" onClick={agregar} disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </div>
      )}

      {resumen.gastosFijos.length === 0 ? (
        <p className="text-sm text-muted">Todavía no tenés gastos fijos. Agregá el primero.</p>
      ) : (
        <ul className="divide-y divide-line">
          {resumen.gastosFijos.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 py-3">
              <span className="font-medium text-ink">{g.nombre}</span>

              {editandoId === g.id ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={montoEditado}
                    onChange={(e) => setMontoEditado(e.target.value)}
                    className="w-32 rounded-lg border border-line bg-bg px-2 py-1 text-sm text-ink outline-none focus:border-brand"
                    autoFocus
                  />
                  <Button variant="ghost" size="sm" onClick={() => setEditandoId(null)}>
                    Cancelar
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => guardarEdicion(g.id)}
                    disabled={guardando}
                  >
                    Guardar
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <span className="font-data font-semibold tabular-nums text-ink">
                    {formatCOP(g.monto)}
                  </span>
                  <button
                    onClick={() => {
                      setEditandoId(g.id);
                      setMontoEditado(String(g.monto));
                      setError(null);
                    }}
                    className="text-sm text-muted hover:text-ink"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => borrar(g.id)}
                    className="text-sm text-status-negative hover:opacity-80"
                  >
                    Borrar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
