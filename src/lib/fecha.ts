// Helpers de fechas. La "vista mensual" es el mes calendario en curso
// salvo que el usuario elija otro mes.

/** Devuelve el mes actual en formato "YYYY-MM". */
export function mesActual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** True si la fecha ISO (YYYY-MM-DD) pertenece al mes dado ("YYYY-MM"). */
export function esDelMes(fechaISO: string, mes: string): boolean {
  return typeof fechaISO === "string" && fechaISO.startsWith(mes);
}

/** Fecha larga en español, ej "10 de julio de 2026". */
export function fechaLargaES(d: Date = new Date()): string {
  const nombres = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  return `${d.getDate()} de ${nombres[d.getMonth()]} de ${d.getFullYear()}`;
}

/** Días que faltan para terminar el mes calendario (incluye hoy). */
export function diasRestantesMes(d: Date = new Date()): number {
  const ultimoDia = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Math.max(0, ultimoDia - d.getDate());
}

/** Nombre legible del mes en español, ej "julio 2026". */
export function nombreMes(mes: string): string {
  const [anio, m] = mes.split("-").map(Number);
  const nombres = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  const nombre = nombres[(m ?? 1) - 1] ?? "";
  return `${nombre} ${anio}`;
}
