import { NextResponse } from "next/server";
import { urlDeAutorizacion } from "@/lib/google/oauth";
import { sesionActual } from "@/lib/auth/sesion-actual";

// GET /api/auth/google -> redirige al consentimiento OAuth de Google.
export async function GET() {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    return NextResponse.redirect(urlDeAutorizacion());
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error de configuración OAuth";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
