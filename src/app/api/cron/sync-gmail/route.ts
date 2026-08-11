import { NextResponse } from "next/server";
import { sincronizarDesdeGmail } from "@/lib/google/gmail";
import { fusionarGastos, listarPerfilesConGmailConectado } from "@/lib/storage";
import { mensajeErrorGmail } from "@/lib/google/error-gmail";

// Vercel Cron puede tardar en recorrer varios perfiles; el default de 10s
// del plan Hobby se queda corto para más de un perfil con muchos correos.
export const maxDuration = 60;

interface ResultadoPerfil {
  perfilId: string;
  ok: boolean;
  gastosNuevos?: number;
  sinMatch?: number;
  error?: string;
}

// GET /api/cron/sync-gmail -> disparado por Vercel Cron una vez al día (ver
// vercel.json y docs/specs/2026-08-02-sincronizacion-automatica-gmail.md).
// Sincroniza Davivienda/Bancolombia para todos los perfiles con Gmail
// conectado, con la misma lógica que el botón manual /api/gmail/sync.
export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secreto || auth !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const perfiles = await listarPerfilesConGmailConectado();
  const resultados: ResultadoPerfil[] = [];

  for (const perfilId of perfiles) {
    try {
      const resultado = await sincronizarDesdeGmail(perfilId);
      if (!resultado.autenticado) {
        resultados.push({ perfilId, ok: false, error: "Token de Gmail inválido o revocado" });
        continue;
      }
      const gastos = resultado.movimientos.filter((m) => m.rol === "gasto");
      const gastosNuevos = await fusionarGastos(perfilId, gastos);
      resultados.push({ perfilId, ok: true, gastosNuevos, sinMatch: resultado.sinMatch });
    } catch (err) {
      // Un perfil que falla no debe frenar la sincronización de los demás.
      console.error(`Error sincronizando perfil ${perfilId}:`, err);
      resultados.push({ perfilId, ok: false, error: mensajeErrorGmail(err) });
    }
  }

  return NextResponse.json({ perfilesSincronizados: perfiles.length, resultados });
}
