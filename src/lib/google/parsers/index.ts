// Registro central de parsers. Agregar aquí cada fuente nueva.
import type { Parser } from "./tipos";
import { bancolombiaGastoParser } from "./bancolombia";
import { daviviendaParser } from "./davivienda";
import { nuParser } from "./nu";
import { happiParser } from "./happi";

export const PARSERS: Parser[] = [
  bancolombiaGastoParser,
  daviviendaParser,
  nuParser,
  happiParser,
];

// Subconjunto validado con correos reales, usado por la sincronización real
// (ver docs/specs/2026-07-28-conexion-gmail-oauth.md). Nu y Happi siguen
// siendo stubs sin confirmar y no se activan todavía.
export const PARSERS_ACTIVOS: Parser[] = [bancolombiaGastoParser, daviviendaParser];

export type { Parser, CorreoNormalizado } from "./tipos";
