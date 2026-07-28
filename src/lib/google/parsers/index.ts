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

export type { Parser, CorreoNormalizado } from "./tipos";
