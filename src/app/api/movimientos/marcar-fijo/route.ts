import { NextResponse } from "next/server";
import { buscarMovimientoPorId, borrarMovimiento, asegurarGastoFijo } from "@/lib/storage";
import { calcularResumen } from "@/lib/resumen";
import { sesionActual } from "@/lib/auth/sesion-actual";

// POST /api/movimientos/marcar-fijo  { id }
// Reclasifica un movimiento detectado como gasto fijo: lo saca de
// "movimientos" y asegura (crea o reutiliza) el gasto fijo correspondiente.
// Ver docs/specs/2026-07-30-reclasificar-gasto-a-fijo.md.
export async function POST(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const id: string = (body.id ?? "").toString();
  const movimiento = await buscarMovimientoPorId(sesion.perfilId, id);
  if (!movimiento) {
    return NextResponse.json({ error: "Movimiento no encontrado" }, { status: 404 });
  }

  await asegurarGastoFijo(sesion.perfilId, movimiento.descripcion || "Gasto fijo", movimiento.monto);
  await borrarMovimiento(sesion.perfilId, id);

  const resumen = await calcularResumen(sesion.perfilId);
  return NextResponse.json({ ok: true, resumen });
}
