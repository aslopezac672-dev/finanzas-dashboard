import { redirect } from "next/navigation";
import { calcularResumen } from "@/lib/resumen";
import { diasRestantesMes } from "@/lib/fecha";
import { formatCOP } from "@/lib/format";
import { sesionActual } from "@/lib/auth/sesion-actual";

export default async function PresupuestoPage() {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const resumen = await calcularResumen(sesion.perfilId);
  const dias = diasRestantesMes();

  const filas = [
    { etiqueta: "Ingreso del mes", valor: resumen.ingreso },
    { etiqueta: "Inversión definida", valor: -resumen.inversionDefinida },
    { etiqueta: "Gastado este mes", valor: -resumen.gastosDelMes },
  ];

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Presupuesto</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Detalle del cálculo de &quot;Plata restante del mes&quot;: ingreso menos inversión y lo
          que llevas gastado.
        </p>
      </header>

      <div className="rounded-card border border-line bg-surface p-6 shadow-sm">
        <ul className="divide-y divide-line">
          {filas.map((f) => (
            <li key={f.etiqueta} className="flex items-center justify-between py-3 text-sm">
              <span className="text-muted">{f.etiqueta}</span>
              <span className="font-data font-semibold tabular-nums text-ink">{formatCOP(f.valor)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <span className="font-semibold text-ink">Restante</span>
          <span className="font-display text-3xl font-bold tabular-nums text-ink">
            {formatCOP(resumen.restante)}
          </span>
        </div>

        <div className="mt-4 text-sm text-muted">
          Te quedan <strong className="text-ink">{dias} días</strong> para terminar el mes.
        </div>
      </div>
    </div>
  );
}
