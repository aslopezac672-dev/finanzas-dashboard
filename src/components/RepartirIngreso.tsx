"use client";

import { useEffect, useRef, useState } from "react";
import { formatCOP } from "@/lib/format";
import type { ResumenMensual } from "@/lib/types";

// Tarjeta "Al iniciar el mes": el usuario define su ingreso y qué % va a ahorro
// e inversión; se calcula cuánto queda "para gastar". Guarda en /api/finanzas.
export default function RepartirIngreso({
  resumen,
  onResumen,
}: {
  resumen: ResumenMensual;
  onResumen: (r: ResumenMensual) => void;
}) {
  const [ingreso, setIngreso] = useState(resumen.ingreso);
  const [ahorroPct, setAhorroPct] = useState(resumen.ahorroPct);
  const [inversionPct, setInversionPct] = useState(resumen.inversionPct);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const aAhorro = Math.round((ingreso * ahorroPct) / 100);
  const aInversion = Math.round((ingreso * inversionPct) / 100);
  const paraGastar = ingreso - aAhorro - aInversion;

  // Guarda con debounce cuando cambian los valores (evita un POST por tecla).
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const res = await fetch("/api/finanzas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mes: resumen.mes, ingreso, ahorroPct, inversionPct }),
      });
      if (res.ok) {
        const data = await res.json();
        onResumen(data.resumen as ResumenMensual);
      }
    }, 500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ingreso, ahorroPct, inversionPct]);

  return (
    <section className="rounded-card border border-line bg-surface p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-ink">Al iniciar el mes</h2>
        <span className="text-sm text-muted">Reparte tu ingreso</span>
      </div>

      <label className="block text-xs font-semibold uppercase tracking-wide text-muted">
        Ingreso de este mes (COP)
      </label>
      <input
        type="number"
        min={0}
        value={ingreso || ""}
        onChange={(e) => setIngreso(Math.max(0, Math.round(Number(e.target.value) || 0)))}
        className="mt-2 w-full rounded-card border border-line bg-bg px-4 py-3 font-data text-2xl font-bold tabular-nums text-ink outline-none placeholder:text-muted focus:border-ink-900"
        placeholder="0"
      />

      <Slider etiqueta="Ahorro" pct={ahorroPct} onPct={setAhorroPct} />
      <Slider etiqueta="Inversión" pct={inversionPct} onPct={setInversionPct} />

      <div className="mt-5 space-y-3 rounded-card bg-bg p-4">
        <Linea icono="✦" etiqueta="A ahorro" valor={aAhorro} />
        <Linea icono="↗" etiqueta="A inversión" valor={aInversion} />
        <div className="border-t border-line" />
        <Linea icono="🛒" etiqueta="Para gastar" valor={paraGastar} fuerte />
      </div>
    </section>
  );
}

function Slider({
  etiqueta,
  pct,
  onPct,
}: {
  etiqueta: string;
  pct: number;
  onPct: (n: number) => void;
}) {
  return (
    <div className="mt-4">
      <div className="mb-1 flex items-center justify-between text-sm font-medium text-ink">
        <span>{etiqueta}</span>
        <span className="font-data tabular-nums">{pct}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={pct}
        onChange={(e) => onPct(Number(e.target.value))}
        className="w-full accent-lime-500"
      />
    </div>
  );
}

function Linea({
  icono,
  etiqueta,
  valor,
  fuerte = false,
}: {
  icono: string;
  etiqueta: string;
  valor: number;
  fuerte?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-sm text-ink">
        <span>{icono}</span>
        <span className={fuerte ? "font-semibold" : ""}>{etiqueta}</span>
      </span>
      <span className={`font-data tabular-nums text-ink ${fuerte ? "text-lg font-bold" : "font-semibold"}`}>
        {formatCOP(valor)}
      </span>
    </div>
  );
}
