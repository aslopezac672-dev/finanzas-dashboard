import { redirect } from "next/navigation";
import { calcularResumenCuentas } from "@/lib/resumen";
import { sesionActual } from "@/lib/auth/sesion-actual";
import CuentaTipoView from "@/components/CuentaTipoView";

export default async function InversionPage() {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const cuentas = await calcularResumenCuentas(sesion.perfilId);
  const inicial = cuentas.find((c) => c.tipo === "inversion")!;

  return <CuentaTipoView tipo="inversion" titulo="Inversión" inicial={inicial} />;
}
