"use client";

import RegistrarGastosForm from "./RegistrarGastosForm";
import type { ResumenMensual } from "@/lib/types";

export default function RegistrarGastosModal({
  onClose,
  onGuardado,
}: {
  onClose: () => void;
  onGuardado: (resumen: ResumenMensual) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-card border border-line bg-surface p-6 shadow-lg">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-ink">Registrar gastos</h2>
            <p className="mt-1 text-sm text-muted">
              Como los bancos no permiten conexión automática directa, aquí tienes las dos formas
              realistas: pegar el extracto que descargas de la app, o agregar un gasto suelto.
            </p>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 text-xl leading-none text-muted hover:text-ink"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        <RegistrarGastosForm onGuardado={onGuardado} onCancelar={onClose} />
      </div>
    </div>
  );
}
