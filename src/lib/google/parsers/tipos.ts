// Interfaz de los parsers de correo por banco.
import type { Fuente, Rol, Movimiento } from "@/lib/types";

/** Correo mínimo normalizado que recibe un parser. */
export interface CorreoNormalizado {
  id: string; // id del mensaje de Gmail
  remitente: string; // header From
  asunto: string; // header Subject
  fecha: string; // ISO YYYY-MM-DD (del header Date)
  texto: string; // cuerpo en texto plano (best-effort)
}

export interface Parser {
  fuente: Fuente;
  rol: Rol;
  /**
   * Query de búsqueda de Gmail para traer SOLO los correos de esta fuente.
   * Ej: 'from:alertasynotificaciones@notificacionesbancolombia.com'
   * DEBE confirmarse con correos reales antes de codificar (ver CLAUDE.md).
   */
  gmailQuery: string;
  /**
   * Extrae el movimiento de un correo. Devuelve null si el correo no matchea
   * el formato esperado (no asumir formatos: manejar el caso de no-match).
   */
  extraer(correo: CorreoNormalizado): Movimiento | null;
}
