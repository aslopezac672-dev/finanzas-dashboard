"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { IconMenu, IconClose } from "./icons";
import IconButton from "./ui/IconButton";
import Sidebar from "./Sidebar";

// Menú de navegación para pantallas chicas: en desktop el Sidebar ya está
// visible (ver AppLayout, `hidden md:block`), pero por debajo de ese
// breakpoint no había ninguna forma de navegar entre secciones. Este botón
// (solo visible en mobile) abre el mismo Sidebar en un drawer.
export default function MobileNav() {
  const [abierto, setAbierto] = useState(false);
  const pathname = usePathname();

  // Cerrar el drawer automáticamente al navegar a otra sección.
  useEffect(() => {
    setAbierto(false);
  }, [pathname]);

  return (
    <div className="md:hidden">
      <IconButton
        aria-label="Abrir menú"
        icon={<IconMenu />}
        className="rounded-full"
        onClick={() => setAbierto(true)}
      />

      {abierto && (
        <div className="fixed inset-0 z-50">
          <button
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-black/50"
            onClick={() => setAbierto(false)}
          />
          <div className="relative flex h-full w-72 max-w-[80vw] flex-col bg-sidebar shadow-lg">
            <div className="flex justify-end p-3">
              <IconButton
                aria-label="Cerrar menú"
                icon={<IconClose />}
                className="rounded-full border-white/10 bg-transparent text-sidebar-ink hover:bg-white/10"
                onClick={() => setAbierto(false)}
              />
            </div>
            <div className="flex-1 overflow-y-auto pb-4">
              <Sidebar />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
