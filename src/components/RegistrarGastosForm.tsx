"use client";

import { useState } from "react";
import { parseCOP } from "@/lib/format";
import type { Fuente, ResumenMensual } from "@/lib/types";
import Button from "./ui/Button";
import Alert from "./ui/Alert";

const BANCOS: { fuente: Fuente; label: string }[] = [
  { fuente: "davivienda", label: "Davivienda" },
  { fuente: "bancolombia", label: "Bancolombia" },
];

type MovimientoEntrada = { fecha: string; descripcion: string; monto: number };

// Parsea líneas "fecha, descripción, valor" (una por renglón). La fecha va
// antes de la primera coma y el valor después de la última, así que una
// descripción con comas no rompe el parseo.
function parsearLineas(texto: string): { validos: MovimientoEntrada[]; invalidas: number } {
  const validos: MovimientoEntrada[] = [];
  let invalidas = 0;

  for (const linea of texto.split("\n")) {
    const l = linea.trim();
    if (!l) continue;

    const idx1 = l.indexOf(",");
    const idx2 = l.lastIndexOf(",");
    if (idx1 === -1 || idx1 === idx2) {
      invalidas++;
      continue;
    }

    const fecha = l.slice(0, idx1).trim();
    const descripcion = l.slice(idx1 + 1, idx2).trim();
    const montoTexto = l.slice(idx2 + 1).trim();
    const monto = parseCOP(montoTexto);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || monto == null || monto === 0) {
      invalidas++;
      continue;
    }

    validos.push({ fecha, descripcion: descripcion || "Movimiento", monto: Math.abs(monto) });
  }

  return { validos, invalidas };
}

export default function RegistrarGastosForm({
  onGuardado,
  onCancelar,
}: {
  onGuardado: (resumen: ResumenMensual) => void;
  onCancelar?: () => void;
}) {
  const [tab, setTab] = useState<"csv" | "uno">("csv");
  const [fuente, setFuente] = useState<Fuente>("davivienda");
  const [texto, setTexto] = useState("");
  const [fecha, setFecha] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [monto, setMonto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function guardar(movimientos: MovimientoEntrada[], lineasIgnoradas = 0) {
    setGuardando(true);
    setError(null);
    setAviso(null);
    try {
      const res = await fetch("/api/gastos-manuales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fuente, movimientos }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudieron guardar los movimientos");
        return;
      }
      onGuardado(data.resumen as ResumenMensual);
      setTexto("");
      setFecha("");
      setDescripcion("");
      setMonto("");
      setAviso(
        lineasIgnoradas > 0
          ? `Se guardaron ${movimientos.length} movimiento(s). ${lineasIgnoradas} línea(s) no se pudieron interpretar y no se guardaron.`
          : `Se guardaron ${movimientos.length} movimiento(s).`,
      );
    } catch {
      setError("No se pudieron guardar los movimientos. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  function handleGuardarCSV() {
    const { validos, invalidas } = parsearLineas(texto);
    if (validos.length === 0) {
      setError(
        invalidas > 0
          ? `Ninguna línea es válida (formato: fecha, descripción, valor). ${invalidas} línea(s) con error.`
          : "Pega al menos una línea con el formato: fecha, descripción, valor",
      );
      return;
    }
    guardar(validos, invalidas);
  }

  function handleGuardarUno() {
    const montoNum = parseCOP(monto);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      setError("La fecha debe tener el formato AAAA-MM-DD");
      return;
    }
    if (montoNum == null || montoNum === 0) {
      setError("El valor no es válido");
      return;
    }
    guardar([{ fecha, descripcion: descripcion.trim() || "Movimiento", monto: Math.abs(montoNum) }]);
  }

  return (
    <div>
      <div className="mb-5 flex gap-2">
        <button
          onClick={() => setTab("csv")}
          className={`rounded-pill px-4 py-2 text-sm font-medium transition-colors ${
            tab === "csv" ? "bg-ink-900 text-paper-100" : "border border-line text-ink hover:bg-bg"
          }`}
        >
          Pegar extracto (CSV)
        </button>
        <button
          onClick={() => setTab("uno")}
          className={`rounded-pill px-4 py-2 text-sm font-medium transition-colors ${
            tab === "uno" ? "bg-ink-900 text-paper-100" : "border border-line text-ink hover:bg-bg"
          }`}
        >
          Agregar uno
        </button>
      </div>

      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
        Banco del extracto
      </label>
      <select
        value={fuente}
        onChange={(e) => setFuente(e.target.value as Fuente)}
        className="mb-4 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink outline-none focus:border-brand"
      >
        {BANCOS.map((b) => (
          <option key={b.fuente} value={b.fuente}>
            {b.label}
          </option>
        ))}
      </select>

      {tab === "csv" ? (
        <>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
            Pega las líneas (fecha, descripción, valor)
          </label>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={6}
            placeholder={"2026-07-09, Éxito supermercado, 128000\n2026-07-08, Uber, 19500\n2026-07-08, Netflix, 44900"}
            className="w-full resize-y rounded-lg border border-line bg-bg px-3 py-2 font-mono text-sm text-ink outline-none focus:border-brand"
          />
          <p className="mt-2 text-xs text-muted">
            Un movimiento por línea. Valores en pesos, los negativos o con signo – cuentan como
            gasto; también puedes exportar el CSV desde la app del banco y pegarlo tal cual.
          </p>
        </>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
              Fecha
            </label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
              Descripción
            </label>
            <input
              type="text"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Éxito supermercado"
              className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
              Valor (COP)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="128000"
              className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink outline-none focus:border-brand"
            />
          </div>
        </div>
      )}

      {error && (
        <div className="mt-3">
          <Alert tone="negative">{error}</Alert>
        </div>
      )}
      {aviso && (
        <div className="mt-3">
          <Alert tone="positive">{aviso}</Alert>
        </div>
      )}

      <div className="mt-6 flex justify-end gap-3">
        {onCancelar && (
          <Button variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={tab === "csv" ? handleGuardarCSV : handleGuardarUno}
          disabled={guardando}
        >
          {guardando ? "Guardando…" : "Guardar movimientos"}
        </Button>
      </div>
    </div>
  );
}
