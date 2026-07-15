import { NextResponse } from "next/server";
import { buscarPerfilPorEmail, crearPerfil } from "@/lib/storage";
import { hashPassword } from "@/lib/auth/password";
import { crearTokenSesion, COOKIE_SESION } from "@/lib/auth/session";

const TREINTA_DIAS_SEG = 30 * 24 * 60 * 60;

// POST /api/auth/signup  { email, password, claveInvitacion }
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const email: string = (body.email ?? "").toString().trim();
  const password: string = (body.password ?? "").toString();
  const claveInvitacion: string = (body.claveInvitacion ?? "").toString();

  const claveEsperada = process.env.SIGNUP_INVITE_CODE;
  if (!claveEsperada) {
    return NextResponse.json(
      { error: "El registro no está habilitado (falta configurar SIGNUP_INVITE_CODE)" },
      { status: 400 },
    );
  }
  if (claveInvitacion !== claveEsperada) {
    return NextResponse.json({ error: "Clave de invitación incorrecta" }, { status: 400 });
  }

  if (!email || !password) {
    return NextResponse.json({ error: "Correo y contraseña son requeridos" }, { status: 400 });
  }

  const existente = await buscarPerfilPorEmail(email);
  if (existente) {
    return NextResponse.json(
      { error: "Ya existe una cuenta con ese correo" },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(password);
  const perfil = await crearPerfil({ email, passwordHash });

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
