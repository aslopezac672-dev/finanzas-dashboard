"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconPanel,
  IconImportar,
  IconMovimientos,
  IconCuentas,
  IconAhorro,
  IconInversion,
  IconPresupuesto,
  IconAjustes,
} from "./icons";

// Barra lateral de navegación. Cada ítem es una ruta real; se resalta según
// la URL actual.
export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-full flex-col bg-sidebar px-4 py-6 text-sidebar-ink">
      <div className="px-3 font-display text-2xl font-extrabold tracking-tight text-lime-500">
        Finance Aid
      </div>

      <nav className="mt-8 flex-1 space-y-6 overflow-y-auto">
        <Grupo titulo="General">
          <Item href="/" icon={<IconPanel />} label="Panel" pathname={pathname} />
          <Item href="/importar" icon={<IconImportar />} label="Importar extracto" pathname={pathname} />
          <Item href="/movimientos" icon={<IconMovimientos />} label="Movimientos" pathname={pathname} />
          <Item href="/cuentas" icon={<IconCuentas />} label="Cuentas" pathname={pathname} />
        </Grupo>

        <Grupo titulo="Metas">
          <Item href="/ahorro" icon={<IconAhorro />} label="Ahorro" pathname={pathname} />
          <Item href="/inversion" icon={<IconInversion />} label="Inversión" pathname={pathname} />
          <Item href="/presupuesto" icon={<IconPresupuesto />} label="Presupuesto" pathname={pathname} />
        </Grupo>
      </nav>

      <div className="mt-6 space-y-1 border-t border-white/10 pt-4">
        {/* "Ajustes" queda fuera de este alcance: sigue siendo solo visual. */}
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-muted transition-colors hover:bg-white/5 hover:text-sidebar-ink">
          <span className="shrink-0">
            <IconAjustes />
          </span>
          <span>Ajustes</span>
        </button>
      </div>
    </aside>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">
        {titulo}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Item({
  href,
  icon,
  label,
  pathname,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  pathname: string | null;
}) {
  const activo = pathname === href;
  return (
    <Link
      href={href}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
        activo
          ? "bg-ink-800 font-semibold text-lime-500"
          : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-ink"
      }`}
    >
      <span className="shrink-0">{icon}</span>
      <span>{label}</span>
    </Link>
  );
}
