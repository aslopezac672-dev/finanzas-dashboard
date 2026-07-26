import { NextResponse } from "next/server";
import { actualizarGastosFijos } from "@/lib/storage";
import { calcularResumen } from "@/lib/resumen";
import { sesionActual } from "@/lib/auth/sesion-actual";
import type { GastoFijo } from "@/lib/types";

function validarMonto(valor: unknown): number | null {
  const monto = Number(valor);
  if (!Number.isFinite(monto) || monto <= 0) return null;
  return Math.round(monto);
}

// POST /api/gastos-fijos  { nombre, monto }
// Crea un gasto fijo nuevo (se suma a gastosDelMes en todos los meses mientras exista).
export async function POST(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const nombre: string = (body.nombre ?? "").toString().trim();
  if (!nombre) {
    return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
  }

  const monto = validarMonto(body.monto);
  if (monto === null) {
    return NextResponse.json({ error: "El valor debe ser un número mayor a 0" }, { status: 400 });
  }

  const nuevo: GastoFijo = {
    id: `fijo-${Date.now()}`,
    nombre,
    monto,
    creadoEn: new Date().toISOString(),
  };

  await actualizarGastosFijos(sesion.perfilId, (store) => {
    store.gastosFijos.push(nuevo);
    return store;
  });

  const resumen = await calcularResumen(sesion.perfilId);
  return NextResponse.json({ ok: true, resumen });
}

// PATCH /api/gastos-fijos  { id, monto }
// Edita el valor de un gasto fijo existente (el nombre no se puede editar).
export async function PATCH(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const id: string = (body.id ?? "").toString();
  const monto = validarMonto(body.monto);
  if (monto === null) {
    return NextResponse.json({ error: "El valor debe ser un número mayor a 0" }, { status: 400 });
  }

  let encontrado = false;
  await actualizarGastosFijos(sesion.perfilId, (store) => {
    const idx = store.gastosFijos.findIndex((g) => g.id === id);
    if (idx >= 0) {
      encontrado = true;
      store.gastosFijos[idx] = { ...store.gastosFijos[idx], monto };
    }
    return store;
  });

  if (!encontrado) {
    return NextResponse.json({ error: "Gasto fijo no encontrado" }, { status: 404 });
  }

  const resumen = await calcularResumen(sesion.perfilId);
  return NextResponse.json({ ok: true, resumen });
}

// DELETE /api/gastos-fijos  { id }
export async function DELETE(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const id: string = (body.id ?? "").toString();
  await actualizarGastosFijos(sesion.perfilId, (store) => {
    store.gastosFijos = store.gastosFijos.filter((g) => g.id !== id);
    return store;
  });

  const resumen = await calcularResumen(sesion.perfilId);
  return NextResponse.json({ ok: true, resumen });
}
