"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Círculo con la inicial del correo del perfil logueado + menú de logout.
export default function UsuarioMenu({ email }: { email: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [cerrando, setCerrando] = useState(false);

  async function handleLogout() {
    setCerrando(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setCerrando(false);
    }
  }

  const inicial = email.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="relative">
      <button
        onClick={() => setAbierto((v) => !v)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-900 text-sm font-semibold text-paper-100"
        title={email}
      >
        {inicial}
      </button>

      {abierto && (
        <div className="absolute right-0 top-full z-10 mt-2 w-48 rounded-lg border border-line bg-surface p-2 shadow-md">
          <p className="truncate px-2 py-1 text-xs text-muted">{email}</p>
          <button
            onClick={handleLogout}
            disabled={cerrando}
            className="w-full rounded-md px-2 py-1.5 text-left text-sm text-ink hover:bg-bg disabled:opacity-50"
          >
            {cerrando ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
        </div>
      )}
    </div>
  );
}
