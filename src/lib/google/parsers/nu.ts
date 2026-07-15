import type { Parser, CorreoNormalizado } from "./tipos";
import { parseCOP } from "@/lib/format";
import type { Movimiento } from "@/lib/types";

// Nu (Nubank) = ahorros -> los movimientos aquí cuentan como AHORRO.
// Nota: el ahorro se confirma/clasifica manualmente; este parser solo
// propone candidatos.
//
// TODO(correos-reales): confirmar remitente y formato.
export const nuParser: Parser = {
  fuente: "nu",
  rol: "ahorro",
  gmailQuery: 'from:(nu.com.co OR nubank.com.co) newer_than:60d',

  extraer(correo: CorreoNormalizado): Movimiento | null {
    const match = correo.texto.match(/\$?\s?[\d.]{4,}/);
    if (!match) return null;
    const monto = parseCOP(match[0]);
    if (monto == null || monto <= 0) return null;

    return {
      id: correo.id,
      fuente: "nu",
      rol: "ahorro",
      monto,
      descripcion: correo.asunto,
      fecha: correo.fecha,
    };
  },
};
