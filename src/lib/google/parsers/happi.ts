import type { Parser, CorreoNormalizado } from "./tipos";
import { parseCOP } from "@/lib/format";
import type { Movimiento } from "@/lib/types";

// Happi = inversiones -> llega como correo de PSE con lo que se INVIERTE cada mes.
// El usuario confirma/clasifica qué cuenta como inversión.
//
// TODO(correos-reales): confirmar si el correo de PSE trae el monto de forma
// parseable o si hay que ingresarlo a mano (ver Preguntas abiertas en CLAUDE.md).
export const happiParser: Parser = {
  fuente: "happi",
  rol: "inversion",
  gmailQuery: 'from:(happi) OR subject:(PSE Happi) newer_than:60d',

  extraer(correo: CorreoNormalizado): Movimiento | null {
    const match = correo.texto.match(/\$?\s?[\d.]{5,}/);
    if (!match) return null;
    const monto = parseCOP(match[0]);
    if (monto == null || monto <= 0) return null;

    return {
      id: correo.id,
      fuente: "happi",
      rol: "inversion",
      monto,
      descripcion: correo.asunto,
      fecha: correo.fecha,
    };
  },
};
