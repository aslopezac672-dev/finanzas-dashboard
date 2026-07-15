// Helper de servidor para leer la sesión actual desde la cookie.
// Se usa en Server Components y route handlers (no en el middleware).
import "server-only";
import { cookies } from "next/headers";
import { COOKIE_SESION, verificarTokenSesion, type PayloadSesion } from "./session";

export async function sesionActual(): Promise<PayloadSesion | null> {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!token) return null;
  return verificarTokenSesion(token);
}
