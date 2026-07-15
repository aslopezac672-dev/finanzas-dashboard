import { NextResponse } from "next/server";
import { actualizarCategorias } from "@/lib/storage";
import { sesionActual } from "@/lib/auth/sesion-actual";
import type { Categoria } from "@/lib/types";

// POST /api/categorias  { tipo: "inversion"|"ahorro", etiqueta, monto, fecha? }
// Agrega una categoría manual (inversión o ahorro clasificado por el usuario).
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
  const monto = Number(body.monto);
  const etiqueta: string = (body.etiqueta ?? "").toString().trim();
  const fecha: string = body.fecha ?? new Date().toISOString().slice(0, 10);

  if (tipo !== "inversion" && tipo !== "ahorro") {
    return NextResponse.json({ error: "tipo debe ser 'inversion' o 'ahorro'" }, { status: 400 });
  }
  if (!Number.isFinite(monto) || monto <= 0) {
    return NextResponse.json({ error: "monto debe ser positivo" }, { status: 400 });
  }
  if (!etiqueta) {
    return NextResponse.json({ error: "etiqueta requerida" }, { status: 400 });
  }

  const nueva: Categoria = {
    id: `${tipo}-${Date.now()}`,
    etiqueta,
    monto: Math.round(monto),
    fecha,
  };
  await actualizarCategorias(sesion.perfilId, (cats) => {
    if (tipo === "inversion") cats.inversiones.push(nueva);
    else cats.ahorros.push(nueva);
    return cats;
  });

  return NextResponse.json({ ok: true, categoria: nueva });
}

// DELETE /api/categorias  { tipo, id }
export async function DELETE(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const { tipo, id } = body;
  if (tipo !== "inversion" && tipo !== "ahorro") {
    return NextResponse.json({ error: "tipo inválido" }, { status: 400 });
  }
  await actualizarCategorias(sesion.perfilId, (cats) => {
    if (tipo === "inversion") cats.inversiones = cats.inversiones.filter((c) => c.id !== id);
    else cats.ahorros = cats.ahorros.filter((c) => c.id !== id);
    return cats;
  });
  return NextResponse.json({ ok: true });
}
