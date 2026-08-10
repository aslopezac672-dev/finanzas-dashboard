import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_SESION, verificarTokenSesion } from "@/lib/auth/session";

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

const RUTAS_PUBLICAS = new Set(["/login", "/signup"]);
// /api/cron/sync-gmail no tiene sesión de usuario (lo dispara Vercel Cron):
// se autoriza con CRON_SECRET dentro de la propia ruta, no con la cookie.
const API_PUBLICAS = new Set(["/api/auth/login", "/api/auth/signup", "/api/cron/sync-gmail"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (RUTAS_PUBLICAS.has(pathname) || API_PUBLICAS.has(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_SESION)?.value;
  const sesion = token ? await verificarTokenSesion(token) : null;

  if (!sesion) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}
