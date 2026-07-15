"use client";

import { useState } from "react";
import { formatCOP } from "@/lib/format";
import type { Fuente, ResumenMensual } from "@/lib/types";
import RegistrarGastosModal from "./RegistrarGastosModal";
import Button from "./ui/Button";

// "Gasto por cuenta": lo gastado en el mes, banco por banco.
// Los gastos vienen de resumen.gastos (derivados de correos); se agrupan por fuente.

type BancoMeta = {
  fuente: Fuente;
  label: string;
  letra: string;
  clases: string; // gradiente + color de texto de la tarjeta
  badge: string; // color del círculo con la letra
};

const BANCOS: BancoMeta[] = [
  {
    fuente: "davivienda",
    label: "Davivienda",
    letra: "D",
    clases: "bg-gradient-to-br from-[#E4141E] to-[#A5101A] text-white",
    badge: "bg-white text-[#E4141E]",
  },
  {
    fuente: "bancolombia",
    label: "Bancolombia",
    letra: "B",
    clases: "bg-gradient-to-br from-[#F4C500] to-[#E0AD00] text-[#3a3320]",
    badge: "bg-[#2a2a2a] text-[#F4C500]",
  },
];

export default function GastoPorCuenta({
  resumen,
  onResumen,
}: {
  resumen: ResumenMensual;
  onResumen: (r: ResumenMensual) => void;
}) {
  const [modalAbierto, setModalAbierto] = useState(false);

  const porFuente = new Map<Fuente, { total: number; count: number }>();
  for (const g of resumen.gastos) {
    const prev = porFuente.get(g.fuente) ?? { total: 0, count: 0 };
    porFuente.set(g.fuente, { total: prev.total + g.monto, count: prev.count + 1 });
  }

  return (
    <section className="rounded-card bg-surface p-6 shadow-sm">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Gasto por cuenta</h2>
          <p className="text-sm text-muted">Lo gastado en julio, banco por banco</p>
        </div>
        <Button variant="secondary" onClick={() => setModalAbierto(true)}>
          + Importar / agregar
        </Button>
      </div>

      {modalAbierto && (
        <RegistrarGastosModal
          onClose={() => setModalAbierto(false)}
          onGuardado={onResumen}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {BANCOS.map((b) => {
          const d = porFuente.get(b.fuente) ?? { total: 0, count: 0 };
          return (
            <div key={b.fuente} className={`rounded-card p-5 ${b.clases}`}>
              <div className="mb-4 flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${b.badge}`}
                >
                  {b.letra}
                </span>
                <span className="font-semibold">{b.label}</span>
              </div>
              <div className="text-sm opacity-80">Gastado este mes</div>
              <div className="mt-1 font-data text-3xl font-extrabold tabular-nums">
                {formatCOP(d.total)}
              </div>
              <div className="mt-3 text-xs opacity-80">
                {d.count} {d.count === 1 ? "compra" : "compras"} este mes
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
