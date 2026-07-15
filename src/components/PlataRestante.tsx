"use client";

import { formatCOP } from "@/lib/format";
import type { ResumenMensual } from "@/lib/types";

// "Plata restante del mes" = ingreso − inversión definida − lo gastado
// (resumen.restante, calculado en el servidor). Se actualiza sola cuando
// cambian los gastos (correos) o el ingreso/inversión ("Al iniciar el mes").
export default function PlataRestante({ resumen }: { resumen: ResumenMensual }) {
  const disponible = Math.max(0, resumen.ingreso - resumen.inversionDefinida);
  const pct = disponible > 0 ? Math.min(100, (resumen.gastosDelMes / disponible) * 100) : 0;

  return (
    <section className="rounded-card bg-surface p-6 shadow-sm">
      <div className="h-[3px] w-7 bg-lime-500" />
      <h2 className="mt-3 text-lg font-bold text-ink">Plata restante del mes</h2>
      <p className="text-sm text-muted">Ingreso menos inversión y lo que llevas gastado</p>

      <div className="mt-4 font-display text-5xl font-bold tabular-nums text-ink">
        {formatCOP(resumen.restante)}
      </div>

      <div className="mt-4 h-2 w-full overflow-hidden rounded-pill bg-paper-200">
        <div className="h-full rounded-pill bg-lime-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 text-xs text-muted">
        Llevas {formatCOP(resumen.gastosDelMes)} de {formatCOP(disponible)} disponibles gastados
      </div>
    </section>
  );
}
