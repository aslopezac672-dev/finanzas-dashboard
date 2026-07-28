import { NextResponse } from "next/server";
import { crearOAuthClient, guardarToken } from "@/lib/google/oauth";
import { sesionActual } from "@/lib/auth/sesion-actual";

// GET /api/auth/google/callback?code=...  -> intercambia el code por tokens
// y los guarda asociados al perfil de la sesión actual.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.redirect(`${origin}/login`);
  }
  if (error) {
    return NextResponse.redirect(`${origin}/cuentas?gmail=error`);
  }
  if (!code) {
    return NextResponse.redirect(`${origin}/cuentas?gmail=sin_code`);
  }

  try {
    const client = crearOAuthClient();
    const { tokens } = await client.getToken(code);
    await guardarToken(sesion.perfilId, tokens);
    return NextResponse.redirect(`${origin}/cuentas?gmail=conectado`);
  } catch {
    return NextResponse.redirect(`${origin}/cuentas?gmail=error`);
  }
}
