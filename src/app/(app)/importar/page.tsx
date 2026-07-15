"use client";

import RegistrarGastosForm from "@/components/RegistrarGastosForm";

export default function ImportarPage() {
  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Importar extracto</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Como los bancos no permiten conexión automática directa, pega el extracto que descargas
          de la app, o agrega un gasto suelto.
        </p>
      </header>

      <div className="rounded-card border border-line bg-surface p-6 shadow-sm">
        <RegistrarGastosForm onGuardado={() => {}} />
      </div>
    </div>
  );
}
