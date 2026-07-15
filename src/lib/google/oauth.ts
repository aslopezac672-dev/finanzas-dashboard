// Cliente OAuth 2.0 de Google. Los secretos vienen de variables de entorno.
// El token del usuario se persiste en data/gmail-token.json (fuera de git).
import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { google } from "googleapis";
import type { OAuth2Client, Credentials } from "google-auth-library";

// Solo lectura de Gmail: no necesitamos más permisos.
export const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];

const TOKEN_PATH = path.join(process.cwd(), "data", "gmail-token.json");

export function crearOAuthClient(): OAuth2Client {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Faltan variables de entorno de Google (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REDIRECT_URI). Revisa .env.local.",
    );
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

/** URL a la que se redirige al usuario para autorizar el acceso a Gmail. */
export function urlDeAutorizacion(): string {
  const client = crearOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline", // para obtener refresh_token
    prompt: "consent",
    scope: SCOPES,
  });
}

export async function guardarToken(tokens: Credentials): Promise<void> {
  await fs.mkdir(path.dirname(TOKEN_PATH), { recursive: true });
  await fs.writeFile(TOKEN_PATH, JSON.stringify(tokens, null, 2), "utf-8");
}

export async function leerToken(): Promise<Credentials | null> {
  try {
    const raw = await fs.readFile(TOKEN_PATH, "utf-8");
    return JSON.parse(raw) as Credentials;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

/**
 * Devuelve un cliente OAuth ya autenticado con el token guardado, o null si
 * el usuario todavía no ha conectado su cuenta de Gmail.
 */
export async function clienteAutenticado(): Promise<OAuth2Client | null> {
  const tokens = await leerToken();
  if (!tokens) return null;
  const client = crearOAuthClient();
  client.setCredentials(tokens);
  // Si el token se refresca solo, lo re-persistimos.
  client.on("tokens", (nuevos) => {
    void guardarToken({ ...tokens, ...nuevos });
  });
  return client;
}
