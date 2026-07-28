// Cliente OAuth 2.0 de Google. Los secretos vienen de variables de entorno.
// El token de cada usuario se persiste en Supabase (tabla "gmail_tokens"),
// aislado por perfil — ver docs/specs/2026-07-28-conexion-gmail-oauth.md.
import "server-only";
import { google } from "googleapis";
import type { OAuth2Client, Credentials } from "google-auth-library";
import { leerGmailToken, guardarGmailToken } from "@/lib/storage";

// Solo lectura de Gmail: no necesitamos más permisos.
export const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];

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

export function guardarToken(perfilId: string, tokens: Credentials): Promise<void> {
  return guardarGmailToken(perfilId, tokens);
}

export function leerToken(perfilId: string): Promise<Credentials | null> {
  return leerGmailToken(perfilId);
}

/**
 * Devuelve un cliente OAuth ya autenticado con el token guardado del perfil,
 * o null si todavía no conectó su cuenta de Gmail.
 */
export async function clienteAutenticado(perfilId: string): Promise<OAuth2Client | null> {
  const tokens = await leerToken(perfilId);
  if (!tokens) return null;
  const client = crearOAuthClient();
  client.setCredentials(tokens);
  // Si el token se refresca solo, lo re-persistimos (Google no siempre
  // reenvía el refresh_token en el refresh, por eso se mergea con el viejo).
  client.on("tokens", (nuevos) => {
    void guardarToken(perfilId, { ...tokens, ...nuevos });
  });
  return client;
}
