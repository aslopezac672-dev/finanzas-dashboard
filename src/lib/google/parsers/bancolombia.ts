import type { Parser, CorreoNormalizado } from "./tipos";
import type { Movimiento } from "@/lib/types";

// Bancolombia = nómina en el modelo original del proyecto, pero el ingreso
// se sigue ingresando a mano ("Al iniciar el mes") — no se parsea ningún
// correo de nómina. Este parser cubre los GASTOS que salen de la cuenta:
// compras con tarjeta débito y transferencias por llave (Bre-B), validado
// con correos reales de julio 2026. Ambos tipos llegan del mismo remitente
// pero con plantillas de texto y formato de monto distintos.

/**
 * "$40.900,00" -> 40900. Formato estándar COP: el punto separa miles, la
 * coma separa los centavos (que se descartan, este dashboard no maneja
 * decimales).
 */
function parseMontoCompra(texto: string): number | null {
  const enteros = texto.split(",")[0].replace(/[^\d]/g, "");
  if (!enteros) return null;
  const n = parseInt(enteros, 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * "$19,500.00" -> 19500. Esta plantilla usa el formato inverso: la coma
 * separa miles y el punto separa los centavos (que también se descartan).
 */
function parseMontoTransferencia(texto: string): number | null {
  const enteros = texto.replace(/,/g, "").split(".")[0];
  const n = parseInt(enteros, 10);
  return Number.isFinite(n) ? n : null;
}

// Remitente confirmado para ambas plantillas de gasto:
const GMAIL_QUERY_GASTOS = "from:alertasynotificaciones@an.notificacionesbancolombia.com";

// NOTA: solo cubre compra con tarjeta débito y transferencia por llave/Bre-B,
// los dos formatos de gasto vistos hasta ahora. Otros movimientos (compras
// con tarjeta de crédito, retiros, etc.) no matchean todavía — agregar
// cuando se confirme ese formato con un correo real.
export const bancolombiaGastoParser: Parser = {
  fuente: "bancolombia",
  rol: "gasto",
  gmailQuery: GMAIL_QUERY_GASTOS,

  extraer(correo: CorreoNormalizado): Movimiento | null {
    const t = correo.texto;

    // Compra con tarjeta débito. Cuerpo real (julio 2026):
    //   Bancolombia: Compraste $40.900,00 en H42 CREPESYWAFFLES H con tu
    //   T.Deb *0270, el 23/07/2026 a las 12:47. Si tienes dudas...
    if (/Compraste/i.test(t)) {
      const mMonto = t.match(/Compraste\s+\$?\s?([\d.,]+)\s+en\s+(.+?)\s+con tu T\.?Deb/i);
      if (!mMonto) return null;
      const monto = parseMontoCompra(mMonto[1]);
      if (monto == null || monto <= 0) return null;

      const mFecha = t.match(/el\s+(\d{2})\/(\d{2})\/(\d{4})\s+a las/i);
      const fecha = mFecha ? `${mFecha[3]}-${mFecha[2]}-${mFecha[1]}` : correo.fecha;

      return {
        id: correo.id,
        fuente: "bancolombia",
        rol: "gasto",
        monto,
        descripcion: mMonto[2].trim(),
        fecha,
      };
    }

    // Transferencia por llave (Bre-B). Cuerpo real (julio 2026):
    //   Bancolombia: ANA, transferiste $19,500.00 a la llave @lulo547595
    //   desde tu cuenta *4366 a EDOUARD JACQUES GUILLAUME BONNEFON el
    //   25/07/26 a las 10:28. Con Bre-b es de una y gratis.
    if (/transferiste/i.test(t)) {
      const mMonto = t.match(/transferiste\s+\$?\s?([\d.,]+)/i);
      if (!mMonto) return null;
      const monto = parseMontoTransferencia(mMonto[1]);
      if (monto == null || monto <= 0) return null;

      const mFecha = t.match(/el\s+(\d{2})\/(\d{2})\/(\d{2})\s+a las/i);
      const fecha = mFecha ? `20${mFecha[3]}-${mFecha[2]}-${mFecha[1]}` : correo.fecha;

      const mDestinatario = t.match(
        /desde tu cuenta \*?\d+ a ([A-ZÁÉÍÓÚÑ\s]+?)\s+el\s+\d{2}\/\d{2}\/\d{2}/i,
      );
      // Si no se pudo capturar el nombre del destinatario (ej. tildes u otro
      // formato no previsto), usar "Transferencia" en vez del asunto del
      // correo (que siempre es genérico: "Alertas y Notificaciones").
      const descripcion = mDestinatario ? mDestinatario[1].trim() : "Transferencia";

      return {
        id: correo.id,
        fuente: "bancolombia",
        rol: "gasto",
        monto,
        descripcion,
        fecha,
      };
    }

    return null;
  },
};
