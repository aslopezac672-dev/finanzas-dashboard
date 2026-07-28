"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "./ui/Button";
import Alert from "./ui/Alert";
import Tag from "./ui/Tag";

// Conectar Gmail (OAuth real) + sincronizar gastos de Davivienda/Bancolombia.
// Ver docs/specs/2026-07-28-conexion-gmail-oauth.md.
export default function ConexionGmail({ gmailConectado }: { gmailConectado: boolean }) {
  const router = useRouter();
  const [sincronizando, setSincronizando] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sincronizar() {
    setSincronizando(true);
    setError(null);
    setResultado(null);
    try {
      const res = await fetch("/api/gmail/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo sincronizar");
        return;
      }
      if (data.autenticado === false) {
        setError(data.mensaje ?? "Gmail no conectado");
        return;
      }
      setResultado(
        data.gastosNuevos > 0
          ? `Se agregaron ${data.gastosNuevos} gasto(s) nuevo(s).`
          : "No hay gastos nuevos.",
      );
      if (data.gastosNuevos > 0) router.refresh();
    } catch {
      setError("No se pudo sincronizar. Intenta de nuevo.");
    } finally {
      setSincronizando(false);
    }
  }

  return (
    <section className="mt-6 rounded-card border border-line bg-surface p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-ink">Conexión con Gmail</h2>
          <p className="text-sm text-muted">
            Sincroniza tus gastos de Davivienda y Bancolombia directo desde tu correo.
          </p>
        </div>
        {gmailConectado ? (
          <Tag tone="positive">Gmail conectado</Tag>
        ) : (
          <Tag tone="neutral">Gmail no conectado</Tag>
        )}
      </div>

      <div className="mt-4">
        {gmailConectado ? (
          <Button variant="secondary" onClick={sincronizar} disabled={sincronizando}>
            {sincronizando ? "Sincronizando…" : "Sincronizar correos"}
          </Button>
        ) : (
          <a
            href="/api/auth/google"
            className="inline-flex items-center gap-2 rounded-card border border-ink-900 bg-ink-900 px-5 py-2.5 text-sm font-semibold text-paper-100 transition-colors hover:border-ink-700 hover:bg-ink-700"
          >
            Conectar Gmail
          </a>
        )}
      </div>

      {resultado && (
        <div className="mt-4">
          <Alert tone="positive">{resultado}</Alert>
        </div>
      )}
      {error && (
        <div className="mt-4">
          <Alert tone="negative">{error}</Alert>
        </div>
      )}
    </section>
  );
}
