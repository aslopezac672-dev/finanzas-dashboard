import { redirect } from "next/navigation";
import { calcularResumen } from "@/lib/resumen";
import { formatCOP } from "@/lib/format";
import { sesionActual } from "@/lib/auth/sesion-actual";
import { clienteAutenticado } from "@/lib/google/oauth";
import ConexionGmail from "@/components/ConexionGmail";
import type { Fuente } from "@/lib/types";

const FUENTES: { fuente: Fuente; label: string; rol: string }[] = [
  { fuente: "davivienda", label: "Davivienda", rol: "Gasto" },
  { fuente: "bancolombia", label: "Bancolombia", rol: "Gasto" },
  { fuente: "nu", label: "Nu", rol: "Ahorro" },
  { fuente: "happi", label: "Happi", rol: "Inversión" },
];

export default async function CuentasPage() {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const [resumen, gmailAuth] = await Promise.all([
    calcularResumen(sesion.perfilId),
    clienteAutenticado(sesion.perfilId),
  ]);

  const totalPorFuente = (fuente: Fuente): number => {
    if (fuente === "nu") return resumen.ahorradoAcumulado;
    if (fuente === "happi") return resumen.inversionDefinida;
    return resumen.gastos.filter((g) => g.fuente === fuente).reduce((a, g) => a + g.monto, 0);
  };

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Cuentas</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Las 4 fuentes conectadas y su rol en el dashboard.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {FUENTES.map((f) => (
          <div key={f.fuente} className="rounded-card border border-line bg-surface p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink">{f.label}</span>
              <span className="rounded-pill bg-bg px-3 py-1 text-xs font-medium text-muted">
                {f.rol}
              </span>
            </div>
            <div className="mt-3 font-data text-2xl font-extrabold tabular-nums text-ink">
              {formatCOP(totalPorFuente(f.fuente))}
            </div>
          </div>
        ))}
      </div>

      <ConexionGmail gmailConectado={gmailAuth !== null} />
    </div>
  );
}
