import { redirect } from "next/navigation";
import { calcularResumen } from "@/lib/resumen";
import { nombreMes } from "@/lib/fecha";
import { sesionActual } from "@/lib/auth/sesion-actual";
import { listarCategoriasPersonalizadas } from "@/lib/storage";
import MovimientosPorCategoria from "@/components/MovimientosPorCategoria";

export default async function MovimientosPage() {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const [resumen, categoriasPersonalizadas] = await Promise.all([
    calcularResumen(sesion.perfilId),
    listarCategoriasPersonalizadas(sesion.perfilId),
  ]);

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Movimientos</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Gastos de <strong className="text-ink">{nombreMes(resumen.mes)}</strong> agrupados por
          categoría. Tocá una categoría para ver los movimientos que la componen.
        </p>
      </header>

      <MovimientosPorCategoria
        gastos={resumen.gastos}
        categoriasPersonalizadas={categoriasPersonalizadas}
      />
    </div>
  );
}
