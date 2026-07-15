import { redirect } from "next/navigation";
import { calcularResumen, calcularGastoDiario } from "@/lib/resumen";
import { fechaLargaES, diasRestantesMes } from "@/lib/fecha";
import { sesionActual } from "@/lib/auth/sesion-actual";
import Dashboard from "@/components/Dashboard";

function saludoSegunHora(h: number): string {
  if (h < 12) return "Buen día";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

// Panel principal (mes en curso). El shell (sidebar + topbar) vive en el
// layout del grupo (app); acá solo el contenido.
export default async function Home() {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const [resumen, gastoDiario] = await Promise.all([
    calcularResumen(sesion.perfilId),
    calcularGastoDiario(sesion.perfilId),
  ]);
  const ahora = new Date();

  return (
    <Dashboard
      resumenInicial={resumen}
      gastoDiario={gastoDiario}
      saludo={saludoSegunHora(ahora.getHours())}
      fechaLarga={fechaLargaES(ahora)}
      diasRestantes={diasRestantesMes(ahora)}
    />
  );
}
