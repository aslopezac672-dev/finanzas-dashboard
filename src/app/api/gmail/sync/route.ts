import { NextResponse } from "next/server";
import { sincronizarDesdeGmail } from "@/lib/google/gmail";
import { fusionarGastos } from "@/lib/storage";
import { sesionActual } from "@/lib/auth/sesion-actual";
import { mensajeErrorGmail } from "@/lib/google/error-gmail";

// POST /api/gmail/sync -> lee correos, detecta movimientos y fusiona los gastos.
export async function POST() {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    const resultado = await sincronizarDesdeGmail(sesion.perfilId);

    if (!resultado.autenticado) {
      return NextResponse.json(
        { autenticado: false, mensaje: "Gmail no conectado. Conecta tu cuenta primero." },
        { status: 200 },
      );
    }

    // Los parsers activos (Davivienda + Bancolombia) solo producen gastos;
    // ingresos/ahorros/inversiones se siguen clasificando manualmente.
    const gastos = resultado.movimientos.filter((m) => m.rol === "gasto");
    const agregados = await fusionarGastos(sesion.perfilId, gastos);

    return NextResponse.json({
      autenticado: true,
      detectados: resultado.movimientos.length,
      gastosNuevos: agregados,
      sinMatch: resultado.sinMatch,
    });
  } catch (err) {
    console.error("Error en /api/gmail/sync:", err);
    return NextResponse.json({ error: mensajeErrorGmail(err) }, { status: 500 });
  }
}
