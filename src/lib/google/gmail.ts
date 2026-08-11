// Cliente de Gmail: busca correos según el query de cada parser, los normaliza
// y produce Movimientos. Solo servidor.
import "server-only";
import { google, type gmail_v1 } from "googleapis";
import type { OAuth2Client } from "google-auth-library";
import { clienteAutenticado } from "./oauth";
import { esErrorTokenInvalido } from "./error-gmail";
import { PARSERS_ACTIVOS, type CorreoNormalizado } from "./parsers";
import { eliminarGmailToken } from "@/lib/storage";
import type { Movimiento } from "@/lib/types";

/** Decodifica un cuerpo base64url de Gmail a texto UTF-8. */
function decodB64(data?: string | null): string {
  if (!data) return "";
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8");
}

/** Extrae el mejor texto plano posible de un mensaje de Gmail. */
function extraerTexto(payload?: gmail_v1.Schema$MessagePart): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodB64(payload.body.data);
  }
  if (payload.parts) {
    // Preferir text/plain; caer a cualquier parte con datos.
    const plain = payload.parts.find((p) => p.mimeType === "text/plain");
    if (plain?.body?.data) return decodB64(plain.body.data);
    return payload.parts.map(extraerTexto).join("\n");
  }
  if (payload.mimeType === "text/html" && payload.body?.data) {
    // Best-effort: quitar tags HTML.
    return decodB64(payload.body.data).replace(/<[^>]+>/g, " ");
  }
  return "";
}

function header(headers: gmail_v1.Schema$MessagePartHeader[] | undefined, nombre: string): string {
  const h = headers?.find((x) => x.name?.toLowerCase() === nombre.toLowerCase());
  return h?.value ?? "";
}

/** Convierte un header Date a ISO YYYY-MM-DD. */
function fechaISO(dateHeader: string, internalDate?: string | null): string {
  const ms = internalDate ? Number(internalDate) : Date.parse(dateHeader);
  const d = Number.isFinite(ms) ? new Date(ms) : new Date();
  return d.toISOString().slice(0, 10);
}

async function buscarIds(
  gmail: gmail_v1.Gmail,
  query: string,
  max = 50,
): Promise<string[]> {
  const res = await gmail.users.messages.list({ userId: "me", q: query, maxResults: max });
  return (res.data.messages ?? []).map((m) => m.id!).filter(Boolean);
}

async function traerCorreo(
  gmail: gmail_v1.Gmail,
  id: string,
): Promise<CorreoNormalizado> {
  const res = await gmail.users.messages.get({ userId: "me", id, format: "full" });
  const msg = res.data;
  const headers = msg.payload?.headers;
  const dateHeader = header(headers, "Date");
  return {
    id,
    remitente: header(headers, "From"),
    asunto: header(headers, "Subject"),
    fecha: fechaISO(dateHeader, msg.internalDate),
    texto: extraerTexto(msg.payload),
  };
}

export interface ResultadoSync {
  autenticado: boolean;
  movimientos: Movimiento[];
  /** Correos revisados que no matchearon ningún formato conocido. */
  sinMatch: number;
}

/**
 * Ejecuta los parsers ya validados (Davivienda + Bancolombia) contra el
 * Gmail del perfil y devuelve los movimientos detectados. Si el perfil no
 * conectó Gmail, devuelve autenticado=false sin fallar.
 */
export async function sincronizarDesdeGmail(perfilId: string): Promise<ResultadoSync> {
  const auth: OAuth2Client | null = await clienteAutenticado(perfilId);
  if (!auth) {
    return { autenticado: false, movimientos: [], sinMatch: 0 };
  }

  const gmail = google.gmail({ version: "v1", auth });
  const movimientos: Movimiento[] = [];
  let sinMatch = 0;

  try {
    for (const parser of PARSERS_ACTIVOS) {
      const ids = await buscarIds(gmail, parser.gmailQuery);
      for (const id of ids) {
        const correo = await traerCorreo(gmail, id);
        const mov = parser.extraer(correo);
        if (mov) movimientos.push(mov);
        else sinMatch++;
      }
    }
  } catch (err) {
    if (esErrorTokenInvalido(err)) {
      // El token quedó muerto del lado de Google: lo borramos para que el
      // perfil vuelva a ver "Gmail no conectado" y pueda reconectar desde la UI.
      await eliminarGmailToken(perfilId);
      return { autenticado: false, movimientos: [], sinMatch: 0 };
    }
    throw err;
  }

  return { autenticado: true, movimientos, sinMatch };
}
