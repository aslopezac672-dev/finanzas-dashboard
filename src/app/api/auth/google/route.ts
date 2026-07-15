import { NextResponse } from "next/server";
import { urlDeAutorizacion } from "@/lib/google/oauth";

// GET /api/auth/google -> redirige al consentimiento OAuth de Google.
export async function GET() {
  try {
    return NextResponse.redirect(urlDeAutorizacion());
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error de configuración OAuth";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
