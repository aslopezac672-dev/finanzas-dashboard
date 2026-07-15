import { redirect } from "next/navigation";
import { calcularResumenCuentas } from "@/lib/resumen";
import { sesionActual } from "@/lib/auth/sesion-actual";
import CuentaTipoView from "@/components/CuentaTipoView";

export default async function AhorroPage() {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const cuentas = await calcularResumenCuentas(sesion.perfilId);
  const inicial = cuentas.find((c) => c.tipo === "ahorro")!;

  return <CuentaTipoView tipo="ahorro" titulo="Ahorro" inicial={inicial} />;
}
