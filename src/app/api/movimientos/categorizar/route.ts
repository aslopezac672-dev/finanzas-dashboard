import { NextResponse } from "next/server";
import {
  buscarMovimientoPorId,
  actualizarCategoriaMovimiento,
  listarCategoriasPersonalizadas,
} from "@/lib/storage";
import { calcularResumen } from "@/lib/resumen";
import { sesionActual } from "@/lib/auth/sesion-actual";
import { CATEGORIAS_BASE } from "@/lib/categorias-gasto";

// POST /api/movimientos/categorizar  { id, categoria, categoriaEmoji? }
// Corrige la categoría de un movimiento. La corrección se "recuerda" por
// comercio en la resolución de agruparGastosPorCategoria (no acá): esta ruta
// solo persiste el movimiento puntual con la categoría canónica ya deduplicada.
// Ver docs/specs/2026-08-10-reclasificar-categoria-gasto.md.
export async function POST(request: Request) {
  const sesion = await sesionActual();
  if (!sesion) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const id: string = (body.id ?? "").toString();
  const categoria: string = (body.categoria ?? "").toString().trim();
  const categoriaEmoji: string = (body.categoriaEmoji ?? "").toString().trim();

  if (!id) {
    return NextResponse.json({ error: "id requerido" }, { status: 400 });
  }
  if (!categoria) {
    return NextResponse.json({ error: "categoria requerida" }, { status: 400 });
  }

  const movimiento = await buscarMovimientoPorId(sesion.perfilId, id);
  if (!movimiento) {
    return NextResponse.json({ error: "Movimiento no encontrado" }, { status: 404 });
  }

  // Dedupe case-insensitive: primero contra las 6 categorías base, luego
  // contra las ya creadas a mano por este perfil. Si matchea alguna, se
  // reusa su nombre/emoji tal cual (se ignora el emoji que mandó el cliente).
  const claveBuscada = categoria.toLowerCase();
  const base = CATEGORIAS_BASE.find((c) => c.nombre.toLowerCase() === claveBuscada);
  let nombreCanonico: string;
  let emojiCanonico: string;

  if (base) {
    nombreCanonico = base.nombre;
    emojiCanonico = base.emoji;
  } else {
    const personalizadas = await listarCategoriasPersonalizadas(sesion.perfilId);
    const existente = personalizadas.find((c) => c.nombre.toLowerCase() === claveBuscada);
    if (existente) {
      nombreCanonico = existente.nombre;
      emojiCanonico = existente.emoji;
    } else {
      nombreCanonico = categoria;
      emojiCanonico = categoriaEmoji || "🏷️";
    }
  }

  await actualizarCategoriaMovimiento(sesion.perfilId, id, nombreCanonico, emojiCanonico);

  const resumen = await calcularResumen(sesion.perfilId);
  return NextResponse.json({ ok: true, categoria: nombreCanonico, emoji: emojiCanonico, resumen });
}
