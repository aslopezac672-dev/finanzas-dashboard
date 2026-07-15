import type { Parser, CorreoNormalizado } from "./tipos";
import type { Movimiento } from "@/lib/types";

// Davivienda = cuenta de uso diario -> la mayoría de los GASTOS salen de aquí.
//
// Formato real de la notificación transaccional (validado con correos reales,
// julio 2026). Remitente: BANCO_DAVIVIENDA@davivienda.com, asunto "DAVIVIENDA".
// El cuerpo relevante es:
//
//   ...se ha registrado el siguiente movimiento de su Tarjeta Crédito
//   terminada en ****0683:
//   Fecha: 2026/07/10
//   Hora: 12:45:18
//   Valor Transacción: 7,900          <- OJO: coma = separador de MILES
//   Clase de Movimiento: Compra .
//   Respuesta: Aprobado(a)            <- solo cuenta si es Aprobado
//   Lugar de Transacción: H01 CREPESYWAFFLES H A
//
// Casos que NO son gasto y deben descartarse (devolver null):
//  - Avisos "su tarjeta ... fue registrada en X" / "TEMPORARY HOLD" (no traen
//    "Valor Transacción" ni "movimiento").
//  - Transacciones con "Respuesta: Declinada(o)..." (rechazadas).
//
// NOTA: la lógica de parseo está espejada en scripts/ingesta-davivienda.mjs,
// que es el pipeline que hoy corre Claude vía el conector de Gmail (ver CLAUDE.md).
// Si cambia el formato, actualizar AMBOS.
export const daviviendaParser: Parser = {
  fuente: "davivienda",
  rol: "gasto",
  gmailQuery: "from:BANCO_DAVIVIENDA@davivienda.com",

  extraer(correo: CorreoNormalizado): Movimiento | null {
    const t = correo.texto;

    // Debe ser un movimiento (no un aviso de registro/hold).
    if (!/se ha registrado el siguiente movimiento/i.test(t)) return null;

    // Solo transacciones aprobadas.
    if (!/Respuesta:\s*Aprobado/i.test(t)) return null;

    const mMonto = t.match(/Valor\s+Transacci[oó]n:\s*([\d.,]+)/i);
    if (!mMonto) return null;
    const monto = parseMontoDavivienda(mMonto[1]);
    if (monto == null || monto <= 0) return null;

    // Fecha de la TRANSACCIÓN (del cuerpo), no del header del correo:
    // los correos pueden llegar pasada la medianoche UTC del día siguiente.
    const mFecha = t.match(/Fecha:\s*(\d{4})\/(\d{2})\/(\d{2})/);
    const fecha = mFecha
      ? `${mFecha[1]}-${mFecha[2]}-${mFecha[3]}`
      : correo.fecha;

    const mLugar = t.match(/Lugar de Transacci[oó]n:\s*(.+)/i);
    const descripcion = mLugar ? mLugar[1].trim() : correo.asunto;

    return {
      id: correo.id,
      fuente: "davivienda",
      rol: "gasto",
      monto,
      descripcion,
      fecha,
    };
  },
};

/**
 * Convierte el monto de Davivienda a entero COP.
 * En estos correos la COMA es separador de miles: "7,900" -> 7900,
 * "67,377" -> 67377. Descartamos cualquier separador (coma o punto).
 */
export function parseMontoDavivienda(texto: string): number | null {
  const limpio = texto.replace(/[^\d]/g, "");
  if (!limpio) return null;
  const n = parseInt(limpio, 10);
  return Number.isFinite(n) ? n : null;
}
