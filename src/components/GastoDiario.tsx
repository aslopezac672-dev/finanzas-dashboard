"use client";

import { formatCOP } from "@/lib/format";

interface Punto {
  fecha: string;
  total: number;
}

const ANCHO = 640;
const ALTO = 160;
const PAD_X = 8;
const PAD_Y_TOP = 14;
const PAD_Y_BOTTOM = 10;

function construirPuntos(datos: Punto[]): { x: number; y: number }[] {
  const max = Math.max(1, ...datos.map((d) => d.total));
  const usableW = ANCHO - PAD_X * 2;
  const usableH = ALTO - PAD_Y_TOP - PAD_Y_BOTTOM;
  return datos.map((d, i) => ({
    x: PAD_X + (i / Math.max(1, datos.length - 1)) * usableW,
    y: PAD_Y_TOP + usableH - (d.total / max) * usableH,
  }));
}

// Curva suave (Catmull-Rom → Bézier) entre los puntos, en vez de segmentos rectos.
function pathSuave(puntos: { x: number; y: number }[]): string {
  if (puntos.length === 0) return "";
  if (puntos.length === 1) return `M ${puntos[0].x} ${puntos[0].y}`;
  let d = `M ${puntos[0].x} ${puntos[0].y}`;
  for (let i = 0; i < puntos.length - 1; i++) {
    const p0 = puntos[i - 1] ?? puntos[i];
    const p1 = puntos[i];
    const p2 = puntos[i + 1];
    const p3 = puntos[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function fechaCorta(iso: string): string {
  const [, m, d] = iso.split("-");
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${parseInt(d, 10)} ${meses[parseInt(m, 10) - 1]}`;
}

// Serie única (sin leyenda: el título ya dice qué se grafica). Curva suave +
// relleno tenue (10%), línea 2px, marcador final con anillo de superficie, y
// un círculo invisible más grande por punto para el tooltip nativo al pasar
// el mouse.
export default function GastoDiario({ datos, promedio }: { datos: Punto[]; promedio: number }) {
  const puntos = construirPuntos(datos);
  if (puntos.length === 0) return null;

  const linea = pathSuave(puntos);
  const base = ALTO - PAD_Y_BOTTOM;
  const area = `${linea} L ${puntos[puntos.length - 1].x} ${base} L ${puntos[0].x} ${base} Z`;
  const ultimo = puntos[puntos.length - 1];

  return (
    <section className="rounded-card bg-ink-900 p-6 text-paper-100">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Gasto diario</h2>
          <p className="text-sm text-mauve-300">Últimos {datos.length} días</p>
        </div>
        <div className="text-right">
          <div className="font-display text-2xl font-bold tabular-nums text-lime-500">
            {formatCOP(promedio)}
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-mauve-300">
            Promedio / día
          </div>
        </div>
      </div>

      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="mt-4 w-full" preserveAspectRatio="none">
        <path d={area} fill="var(--lime-500)" opacity={0.15} stroke="none" />
        <path
          d={linea}
          fill="none"
          stroke="var(--lime-500)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {puntos.map((p, i) => (
          <circle key={datos[i].fecha} cx={p.x} cy={p.y} r={10} fill="transparent">
            <title>{`${fechaCorta(datos[i].fecha)}: ${formatCOP(datos[i].total)}`}</title>
          </circle>
        ))}
        <circle cx={ultimo.x} cy={ultimo.y} r={4} fill="var(--lime-500)" stroke="var(--ink-900)" strokeWidth={2} />
      </svg>
    </section>
  );
}
