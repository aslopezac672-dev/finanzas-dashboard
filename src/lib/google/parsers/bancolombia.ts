import type { Parser, CorreoNormalizado } from "./tipos";
import { parseCOP } from "@/lib/format";
import type { Movimiento } from "@/lib/types";

// Bancolombia = nómina -> aquí LLEGA EL INGRESO mensual.
//
// TODO(correos-reales): confirmar remitente y cómo distinguir el correo de
// nómina de otras notificaciones. Por ahora solo es un stub.
export const bancolombiaParser: Parser = {
  fuente: "bancolombia",
  rol: "ingreso",
  gmailQuery: 'from:(bancolombia.com.co OR notificacionesbancolombia.com) newer_than:60d',

  extraer(correo: CorreoNormalizado): Movimiento | null {
    const match = correo.texto.match(/\$?\s?[\d.]{5,}/);
    if (!match) return null;
    const monto = parseCOP(match[0]);
    if (monto == null || monto <= 0) return null;

    return {
      id: correo.id,
      fuente: "bancolombia",
      rol: "ingreso",
      monto,
      descripcion: correo.asunto,
      fecha: correo.fecha,
    };
  },
};
