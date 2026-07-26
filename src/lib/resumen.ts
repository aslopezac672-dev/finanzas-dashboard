// Lógica financiera: arma el ResumenMensual aplicando las reglas de negocio.
import "server-only";
import { leerConfig, leerCategorias, leerGastos, leerCuentas, leerGastosFijos } from "./storage";
import { esDelMes, mesActual } from "./fecha";
import type { ResumenMensual, ConfigMes, ResumenCuenta } from "./types";

const CONFIG_MES_VACIO: ConfigMes = {
  ingreso: 0,
  inversionDefinida: 0,
  ahorroPct: 10,
  inversionPct: 10,
  presupuesto: 0,
};

/**
 * Calcula el resumen del mes indicado (por defecto, el mes en curso).
 *
 * Reglas (ver CLAUDE.md):
 *  - gastosDelMes: suma de gastos detectados en correos dentro del mes.
 *  - invertidoAcumulado / ahorradoAcumulado: suma de categorías manuales del mes.
 *  - restante = ingreso - gastosDelMes - inversionDefinida
 *    (el ahorro se muestra como saldo acumulado, no se resta aquí).
 */
export async function calcularResumen(
  perfilId: string,
  mes: string = mesActual(),
): Promise<ResumenMensual> {
  const [config, categorias, gastosStore, gastosFijosStore] = await Promise.all([
    leerConfig(perfilId),
    leerCategorias(perfilId),
    leerGastos(perfilId),
    leerGastosFijos(perfilId),
  ]);

  const cfg = config.meses[mes] ?? CONFIG_MES_VACIO;

  const gastos = gastosStore.movimientos.filter(
    (m) => m.rol === "gasto" && esDelMes(m.fecha, mes),
  );
  const gastosFijos = gastosFijosStore.gastosFijos;
  // Los gastos fijos no tienen fecha propia: cuentan en cualquier mes mientras existan.
  const totalGastosFijos = suma(gastosFijos.map((g) => g.monto));
  const gastosDelMes = suma(gastos.map((g) => g.monto)) + totalGastosFijos;

  const inversiones = categorias.inversiones.filter((c) => esDelMes(c.fecha, mes));
  const ahorros = categorias.ahorros.filter((c) => esDelMes(c.fecha, mes));

  const invertidoAcumulado = suma(inversiones.map((c) => c.monto));
  const ahorradoAcumulado = suma(ahorros.map((c) => c.monto));

  const restante = cfg.ingreso - gastosDelMes - cfg.inversionDefinida;

  return {
    mes,
    ingreso: cfg.ingreso,
    gastosDelMes,
    inversionDefinida: cfg.inversionDefinida,
    invertidoAcumulado,
    ahorradoAcumulado,
    restante,
    ahorroPct: cfg.ahorroPct ?? 10,
    inversionPct: cfg.inversionPct ?? 10,
    presupuesto: cfg.presupuesto ?? 0,
    gastos,
    inversiones,
    ahorros,
    gastosFijos,
  };
}

function suma(nums: number[]): number {
  return nums.reduce((acc, n) => acc + n, 0);
}

/**
 * Calcula el saldo de la cuenta de ahorro y de inversión (máximo una por
 * tipo): saldo base manual + la suma de los aportes automáticos
 * (ingreso × %ahorro/%inversión) de TODOS los meses con ingreso definido
 * en config.meses (acumulado histórico, no solo el mes en curso).
 */
export async function calcularResumenCuentas(
  perfilId: string,
  mes: string = mesActual(),
): Promise<ResumenCuenta[]> {
  const [config, cuentasStore] = await Promise.all([leerConfig(perfilId), leerCuentas(perfilId)]);

  const tipos: Array<"ahorro" | "inversion"> = ["ahorro", "inversion"];

  return tipos.map((tipo) => {
    const cuenta = cuentasStore.cuentas.find((c) => c.tipo === tipo) ?? null;
    let aporteHistoricoTotal = 0;
    let aporteEsteMes = 0;

    for (const [m, cfg] of Object.entries(config.meses)) {
      const pct = (tipo === "ahorro" ? cfg.ahorroPct : cfg.inversionPct) ?? 10;
      const aporte = Math.round((cfg.ingreso * pct) / 100);
      aporteHistoricoTotal += aporte;
      if (m === mes) aporteEsteMes = aporte;
    }

    return {
      tipo,
      cuenta,
      aporteHistoricoTotal,
      aporteEsteMes,
      saldoTotal: (cuenta?.saldoBase ?? 0) + aporteHistoricoTotal,
    };
  });
}

/**
 * Gasto total por día de los últimos `dias` días calendario (ventana móvil
 * desde `hoy`, puede cruzar el mes anterior). Rellena con 0 los días sin
 * gasto para que el gráfico siempre tenga `dias` puntos.
 */
export async function calcularGastoDiario(
  perfilId: string,
  dias = 14,
  hoy: Date = new Date(),
): Promise<{ datos: { fecha: string; total: number }[]; promedio: number }> {
  const gastosStore = await leerGastos(perfilId);

  const porFecha = new Map<string, number>();
  for (const m of gastosStore.movimientos) {
    if (m.rol !== "gasto") continue;
    porFecha.set(m.fecha, (porFecha.get(m.fecha) ?? 0) + m.monto);
  }

  const fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const inicio = new Date(fin);
  inicio.setDate(inicio.getDate() - (dias - 1));

  const datos: { fecha: string; total: number }[] = [];
  for (let i = 0; i < dias; i++) {
    const d = new Date(inicio);
    d.setDate(d.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    datos.push({ fecha: iso, total: porFecha.get(iso) ?? 0 });
  }

  const promedio = Math.round(suma(datos.map((d) => d.total)) / dias);

  return { datos, promedio };
}
