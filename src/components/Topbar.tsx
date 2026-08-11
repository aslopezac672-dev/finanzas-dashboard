import { IconSearch, IconHeart, IconPie } from "./icons";
import UsuarioMenu from "./UsuarioMenu";
import IconButton from "./ui/IconButton";
import MobileNav from "./MobileNav";

// Barra superior: buscador (visual por ahora) + accesos y menú del perfil logueado.
export default function Topbar({ email }: { email: string }) {
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <MobileNav />
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-pill border border-line bg-surface px-3 py-2 text-muted shadow-sm sm:gap-3 sm:px-5 sm:py-3">
        <IconSearch className="shrink-0" />
        <span className="truncate text-sm">Buscar un movimiento, cuenta o categoría…</span>
      </div>
      <IconButton
        aria-label="Favoritos"
        icon={<IconHeart />}
        className="hidden rounded-full sm:flex"
      />
      <IconButton aria-label="Resumen" icon={<IconPie />} className="rounded-full" />
      <UsuarioMenu email={email} />
    </div>
  );
}
