import { NextResponse } from "next/server";
import { fusionarGastos } from "@/lib/storage";
import { calcularResumen } from "@/lib/resumen";
import { sesionActual } from "@/lib/auth/sesion-actual";
import type { Fuente, Movimiento } from "@/lib/types";

// Cuentas para las que "Gasto por cuenta" acepta registro manual/CSV.
const FUENTES_VALIDAS = new Set<Fuente>(["davivienda", "bancolombia"]);

function slug(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

// POST /api/gastos-manuales  { fuente, movimientos: [{ fecha, descripcion, monto }] }
// Registro manual de gastos (pegar extracto o agregar uno) cuando el banco no
// se puede leer por correo. Cada movimiento se guarda con rol "gasto".
export async function POST(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const fuente: string = body.fuente;
  if (!FUENTES_VALIDAS.has(fuente as Fuente)) {
    return NextResponse.json({ error: "Banco inválido" }, { status: 400 });
  }

  const entradas: unknown[] = Array.isArray(body.movimientos) ? body.movimientos : [];
  if (entradas.length === 0) {
    return NextResponse.json({ error: "No hay movimientos para guardar" }, { status: 400 });
  }

  const movimientos: Movimiento[] = [];
  let invalidos = 0;

  entradas.forEach((e, i) => {
    const entrada = e as { fecha?: unknown; descripcion?: unknown; monto?: unknown };
    const fecha = (entrada.fecha ?? "").toString().trim();
    const descripcion = (entrada.descripcion ?? "").toString().trim() || "Movimiento";
    const monto = Math.abs(Math.round(Number(entrada.monto)));

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !Number.isFinite(monto) || monto <= 0) {
      invalidos++;
      return;
    }

    movimientos.push({
      id: `manual-${fuente}-${fecha}-${monto}-${slug(descripcion)}-${i}`,
      fuente: fuente as Fuente,
      rol: "gasto",
      monto,
      descripcion,
      fecha,
    });
  });

  if (movimientos.length === 0) {
    return NextResponse.json(
      { error: "Ninguna línea se pudo interpretar (revisa fecha, descripción y valor)" },
      { status: 400 },
    );
  }

  const agregados = await fusionarGastos(sesion.perfilId, movimientos);
  const resumen = await calcularResumen(sesion.perfilId);

  return NextResponse.json({ ok: true, agregados, invalidos, resumen });
}
