"use client";

import { useState } from "react";
import { formatCOP, parseCOP } from "@/lib/format";
import type { ResumenCuenta } from "@/lib/types";
import Button from "./ui/Button";
import Alert from "./ui/Alert";

export default function CuentaTipoView({
  tipo,
  titulo,
  inicial,
}: {
  tipo: "ahorro" | "inversion";
  titulo: string;
  inicial: ResumenCuenta;
}) {
  const [resumenCuenta, setResumenCuenta] = useState(inicial);
  const [editando, setEditando] = useState(resumenCuenta.cuenta === null);
  const [nombre, setNombre] = useState(resumenCuenta.cuenta?.nombre ?? "");
  const [saldoBase, setSaldoBase] = useState(
    resumenCuenta.cuenta ? String(resumenCuenta.cuenta.saldoBase) : "",
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setError(null);
    const saldoNum = parseCOP(saldoBase);
    if (!nombre.trim()) {
      setError("El nombre de la cuenta es requerido");
      return;
    }
    if (saldoNum == null || saldoNum < 0) {
      setError("El saldo debe ser un número mayor o igual a 0");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch("/api/cuentas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo, nombre: nombre.trim(), saldoBase: saldoNum }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo guardar la cuenta");
        return;
      }
      const actualizada = (data.cuentas as ResumenCuenta[]).find((c) => c.tipo === tipo);
      if (actualizada) {
        setResumenCuenta(actualizada);
        setNombre(actualizada.cuenta?.nombre ?? "");
        setSaldoBase(actualizada.cuenta ? String(actualizada.cuenta.saldoBase) : "");
      }
      setEditando(false);
    } catch {
      setError("No se pudo guardar la cuenta. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">{titulo}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          {tipo === "ahorro"
            ? "Tu cuenta de ahorro: saldo que ya tenías + lo que vas destinando de tu ingreso cada mes."
            : "Tu cuenta de inversión: saldo que ya tenías + lo que vas destinando de tu ingreso cada mes."}
        </p>
      </header>

      <div className="rounded-card border border-line bg-surface p-6 shadow-sm">
        {!editando && resumenCuenta.cuenta ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm text-muted">{resumenCuenta.cuenta.nombre}</div>
                <div className="mt-1 font-data text-4xl font-extrabold tabular-nums text-ink">
                  {formatCOP(resumenCuenta.saldoTotal)}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setEditando(true)}>
                Editar saldo
              </Button>
            </div>
            <div className="mt-4 rounded-card bg-bg px-4 py-3 text-sm text-muted">
              Aporte de este mes:{" "}
              <strong className="font-data text-ink">{formatCOP(resumenCuenta.aporteEsteMes)}</strong>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {!resumenCuenta.cuenta && (
              <p className="text-sm text-muted">
                Todavía no tenés una cuenta de {tipo === "ahorro" ? "ahorro" : "inversión"}. Creála
                con el nombre que quieras (banco, o &quot;Efectivo&quot;) y el saldo que ya tenés
                ahorrado.
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
                Nombre de la cuenta
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder={tipo === "ahorro" ? "Nubank" : "Happi"}
                className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
                Saldo actual (COP)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={saldoBase}
                onChange={(e) => setSaldoBase(e.target.value)}
                placeholder="3000000"
                className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink outline-none focus:border-brand"
              />
            </div>
            {error && <Alert tone="negative">{error}</Alert>}
            <div className="flex justify-end gap-3 pt-2">
              {resumenCuenta.cuenta && (
                <Button variant="ghost" onClick={() => setEditando(false)}>
                  Cancelar
                </Button>
              )}
              <Button variant="secondary" onClick={guardar} disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
