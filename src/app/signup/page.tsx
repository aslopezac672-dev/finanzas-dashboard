"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [claveInvitacion, setClaveInvitacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, claveInvitacion }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo crear la cuenta");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("No se pudo crear la cuenta. Intenta de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <Card className="w-full max-w-sm">
        <div className="mb-6 font-display text-2xl font-bold tracking-tight text-ink-900">
          Finance Aid
        </div>
        <h1 className="mb-6 text-lg font-semibold text-ink">Crear cuenta</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="email"
            label="Correo"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="password"
            label="Contraseña"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            id="claveInvitacion"
            label="Clave de invitación"
            type="password"
            required
            value={claveInvitacion}
            onChange={(e) => setClaveInvitacion(e.target.value)}
          />

          {error && <Alert tone="negative">{error}</Alert>}

          <Button type="submit" variant="primary" disabled={cargando} className="w-full justify-center">
            {cargando ? "Creando cuenta…" : "Crear cuenta"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-medium text-ink underline">
            Inicia sesión
          </Link>
        </p>
      </Card>
    </div>
  );
}
