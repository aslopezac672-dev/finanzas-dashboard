import { NextResponse } from "next/server";
import { actualizarCuentas } from "@/lib/storage";
import { calcularResumenCuentas } from "@/lib/resumen";
import { sesionActual } from "@/lib/auth/sesion-actual";
import type { Cuenta } from "@/lib/types";

// GET /api/cuentas -> saldo calculado de la cuenta de ahorro y de inversión
export async function GET() {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  const cuentas = await calcularResumenCuentas(sesion.perfilId);
  return NextResponse.json({ cuentas });
}

// POST /api/cuentas  { tipo: "ahorro"|"inversion", nombre, saldoBase }
// Crea o actualiza (upsert) la cuenta de ese tipo. Máximo una por tipo.
export async function POST(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const tipo: string = body.tipo;
  if (tipo !== "ahorro" && tipo !== "inversion") {
    return NextResponse.json({ error: "tipo debe ser 'ahorro' o 'inversion'" }, { status: 400 });
  }

  const nombre: string = (body.nombre ?? "").toString().trim();
  if (!nombre) {
    return NextResponse.json({ error: "nombre requerido" }, { status: 400 });
  }

  const saldoBase = Number(body.saldoBase);
  if (!Number.isFinite(saldoBase) || saldoBase < 0) {
    return NextResponse.json({ error: "saldoBase debe ser un número mayor o igual a 0" }, { status: 400 });
  }

  const nueva: Cuenta = {
    tipo,
    nombre,
    saldoBase: Math.round(saldoBase),
    actualizadoEn: new Date().toISOString(),
  };

  await actualizarCuentas(sesion.perfilId, (store) => {
    const idx = store.cuentas.findIndex((c) => c.tipo === tipo);
    if (idx >= 0) store.cuentas[idx] = nueva;
    else store.cuentas.push(nueva);
    return store;
  });

  const cuentas = await calcularResumenCuentas(sesion.perfilId);
  return NextResponse.json({ ok: true, cuentas });
}
