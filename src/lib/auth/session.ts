// Firma y verificación de la cookie de sesión (JWT). Sin "server-only": debe
// poder ejecutarse tanto en route handlers (Node) como en el middleware
// (Edge Runtime), y `jose` es compatible con ambos.
import { SignJWT, jwtVerify } from "jose";

export const COOKIE_SESION = "session";
const DURACION = "30d";

export interface PayloadSesion {
  perfilId: string;
  email: string;
}

function obtenerSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET no está configurado (ver .env.local.example)");
  }
  return new TextEncoder().encode(secret);
}

export async function crearTokenSesion(payload: PayloadSesion): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(DURACION)
    .sign(obtenerSecret());
}

export async function verificarTokenSesion(token: string): Promise<PayloadSesion | null> {
  try {
    const { payload } = await jwtVerify(token, obtenerSecret());
    if (typeof payload.perfilId !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return { perfilId: payload.perfilId, email: payload.email };
  } catch {
    return null;
  }
}
