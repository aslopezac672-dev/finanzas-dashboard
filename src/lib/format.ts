// Helpers de presentación para moneda colombiana (COP).
// Internamente los montos son enteros; esto es SOLO formateo visual.

/**
 * Formatea un entero en COP con punto como separador de miles y sin decimales.
 * Ej: 1000000 -> "$1.000.000"
 */
export function formatCOP(monto: number): string {
  const entero = Math.round(monto);
  const negativo = entero < 0;
  const abs = Math.abs(entero).toString();
  const conPuntos = abs.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativo ? "-" : ""}$${conPuntos}`;
}

/**
 * Convierte un texto de monto colombiano a entero.
 * Acepta formatos como "$1.000.000", "1.000.000,00", "1000000".
 * Retorna null si no logra interpretar un número.
 */
export function parseCOP(texto: string): number | null {
  if (!texto) return null;
  // Quitar todo menos dígitos, puntos, comas y signo.
  let limpio = texto.replace(/[^\d.,-]/g, "");
  if (!limpio) return null;
  // En COP el punto es separador de miles y la coma decimal.
  // Descartamos la parte decimal (no manejamos centavos).
  limpio = limpio.split(",")[0];
  limpio = limpio.replace(/\./g, "");
  const n = parseInt(limpio, 10);
  return Number.isFinite(n) ? n : null;
}
