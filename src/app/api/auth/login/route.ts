import { NextResponse } from "next/server";
import { buscarPerfilPorEmail } from "@/lib/storage";
import { verifyPassword } from "@/lib/auth/password";
import { crearTokenSesion, COOKIE_SESION } from "@/lib/auth/session";

const TREINTA_DIAS_SEG = 30 * 24 * 60 * 60;
const ERROR_CREDENCIALES = "Correo o contraseña incorrectos";

// POST /api/auth/login  { email, password }
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const email: string = (body.email ?? "").toString().trim();
  const password: string = (body.password ?? "").toString();

  const perfil = await buscarPerfilPorEmail(email);
  if (!perfil) {
    return NextResponse.json({ error: ERROR_CREDENCIALES }, { status: 401 });
  }

  const valido = await verifyPassword(password, perfil.passwordHash);
  if (!valido) {
    return NextResponse.json({ error: ERROR_CREDENCIALES }, { status: 401 });
  }

  const token = await crearTokenSesion({ perfilId: perfil.id, email: perfil.email });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: TREINTA_DIAS_SEG,
    path: "/",
  });
  return response;
}
