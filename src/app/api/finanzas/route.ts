import { NextResponse } from "next/server";
import { calcularResumen } from "@/lib/resumen";
import { actualizarConfig } from "@/lib/storage";
import { mesActual } from "@/lib/fecha";
import { clienteAutenticado } from "@/lib/google/oauth";
import { sesionActual } from "@/lib/auth/sesion-actual";

// GET /api/finanzas?mes=YYYY-MM  -> resumen del mes (por defecto el actual)
export async function GET(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mes = searchParams.get("mes") ?? mesActual();
  const [resumen, auth] = await Promise.all([
    calcularResumen(sesion.perfilId, mes),
    clienteAutenticado(sesion.perfilId),
  ]);
  return NextResponse.json({ resumen, gmailConectado: auth !== null });
}

// POST /api/finanzas  { mes, ingreso?, ahorroPct?, inversionPct?, presupuesto?, inversionDefinida? }
// Guarda la configuración del mes (parcial: solo actualiza lo que llega).
export async function POST(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const mes: string = body.mes ?? mesActual();

  // Solo se pisan los campos numéricos válidos que llegan en el body.
  const num = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined;
  };

  // Lectura + modificación + escritura atómica: dos tarjetas del dashboard
  // (ingreso y presupuesto) pueden guardar casi al mismo tiempo, y esto evita
  // que una pise el cambio de la otra.
  await actualizarConfig(sesion.perfilId, (config) => {
    const previo = config.meses[mes] ?? {
      ingreso: 0,
      inversionDefinida: 0,
      ahorroPct: 10,
      inversionPct: 10,
      presupuesto: 0,
    };

    const ingreso = num(body.ingreso) ?? previo.ingreso;
    const ahorroPct = num(body.ahorroPct, 0, 100) ?? previo.ahorroPct ?? 10;
    const inversionPct = num(body.inversionPct, 0, 100) ?? previo.inversionPct ?? 10;
    const presupuesto = num(body.presupuesto) ?? previo.presupuesto ?? 0;
    // inversionDefinida se deriva del % de inversión salvo que llegue explícita.
    const inversionDefinida =
      num(body.inversionDefinida) ?? Math.round((ingreso * inversionPct) / 100);

    config.meses[mes] = {
      ingreso,
      inversionDefinida,
      ahorroPct,
      inversionPct,
      presupuesto,
    };
    return config;
  });

  const resumen = await calcularResumen(sesion.perfilId, mes);
  return NextResponse.json({ ok: true, resumen });
}
