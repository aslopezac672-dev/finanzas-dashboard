// Registro central de parsers. Agregar aquí cada fuente nueva.
import type { Parser } from "./tipos";
import { bancolombiaParser } from "./bancolombia";
import { daviviendaParser } from "./davivienda";
import { nuParser } from "./nu";
import { happiParser } from "./happi";

export const PARSERS: Parser[] = [
  bancolombiaParser,
  daviviendaParser,
  nuParser,
  happiParser,
];

export type { Parser, CorreoNormalizado } from "./tipos";
