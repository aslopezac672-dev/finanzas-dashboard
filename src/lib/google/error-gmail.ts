import "server-only";

// Errores de la librería googleapis (GaxiosError) traen el detalle real en
// response.data.error_description — err.message solo trae el código corto
// (ej. "invalid_grant"), insuficiente para diagnosticar el problema real.
export function mensajeErrorGmail(err: unknown): string {
  if (err && typeof err === "object") {
    const anyErr = err as {
      message?: string;
      response?: { data?: { error?: string; error_description?: string } };
    };
    const codigo = anyErr.response?.data?.error;
    const descripcion = anyErr.response?.data?.error_description;
    if (codigo || descripcion) {
      return [codigo, descripcion].filter(Boolean).join(": ");
    }
    if (anyErr.message) return anyErr.message;
  }
  return "Error al sincronizar";
}

/** True si el error de Google es un token de OAuth muerto (expirado o revocado). */
export function esErrorTokenInvalido(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const anyErr = err as { response?: { data?: { error?: string } } };
  return anyErr.response?.data?.error === "invalid_grant";
}
