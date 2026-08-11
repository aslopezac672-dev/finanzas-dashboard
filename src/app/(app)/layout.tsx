import { redirect } from "next/navigation";
import { sesionActual } from "@/lib/auth/sesion-actual";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";

// Shell compartido (sidebar + topbar) de todas las secciones protegidas.
// El middleware ya garantiza que solo se llega acá con sesión válida, pero
// se valida de nuevo por si se renderiza fuera de ese flujo.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen">
      <div className="sticky top-0 hidden h-screen w-64 shrink-0 md:block">
        <Sidebar />
      </div>

      <main className="min-w-0 flex-1 px-5 py-6 sm:px-8">
        <Topbar email={sesion.email} />
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}
