"use client";

import { useState } from "react";
import type { ResumenMensual } from "@/lib/types";
import GastoPorCuenta from "./GastoPorCuenta";
import RepartirIngreso from "./RepartirIngreso";
import PlataRestante from "./PlataRestante";
import GastosPorCategoria from "./GastosPorCategoria";
import GastoDiario from "./GastoDiario";
import GastosFijos from "./GastosFijos";

// Orquestador del panel: mantiene el resumen en estado y lo actualiza cuando
// las tarjetas editables guardan cambios de configuración.
export default function Dashboard({
  resumenInicial,
  gastoDiario,
  saludo,
  fechaLarga,
  diasRestantes,
}: {
  resumenInicial: ResumenMensual;
  gastoDiario: { datos: { fecha: string; total: number }[]; promedio: number };
  saludo: string;
  fechaLarga: string;
  diasRestantes: number;
}) {
  const [resumen, setResumen] = useState<ResumenMensual>(resumenInicial);

  const disponible = Math.max(0, resumen.ingreso - resumen.inversionDefinida);
  const pctGastado = disponible > 0 ? Math.round((resumen.gastosDelMes / disponible) * 100) : 0;

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
          {saludo}, Ana Sofía <span className="align-middle">👋</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Este es el resumen de tu plata hoy, <strong className="text-ink">{fechaLarga}</strong>.{" "}
          {resumen.ingreso > 0 ? (
            <>
              Vas bien: has gastado el <strong className="text-ink">{pctGastado}%</strong> de tu
              plata disponible del mes y te quedan{" "}
              <strong className="text-ink">{diasRestantes} días</strong>.
            </>
          ) : (
            <>
              Define tu ingreso del mes para ver tu avance. Te quedan{" "}
              <strong className="text-ink">{diasRestantes} días</strong>.
            </>
          )}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <GastoPorCuenta resumen={resumen} onResumen={setResumen} />
          <GastoDiario datos={gastoDiario.datos} promedio={gastoDiario.promedio} />
          <PlataRestante resumen={resumen} />
          <GastosPorCategoria resumen={resumen} />
          <GastosFijos resumen={resumen} onResumen={setResumen} />
        </div>
        <div className="space-y-5">
          <RepartirIngreso resumen={resumen} onResumen={setResumen} />
        </div>
      </div>
    </div>
  );
}
