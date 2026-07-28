# CLAUDE.md

Guía del proyecto para Claude Code. Este archivo es la memoria de trabajo del proyecto: descríbe qué se está construyendo, las decisiones tomadas y las convenciones a respetar.

## Qué es este proyecto

Dashboard personal de finanzas. Objetivos principales:

1. **Lectura de gastos por correo** — Conectarse a Gmail, leer las notificaciones de los bancos y actualizar automáticamente lo **consumido este mes**.
2. **Vista de patrimonio** — Mostrar cuánta plata va **invertida** y cuánta va **ahorrada**.
3. **Calculador mensual** — A partir del ingreso mensual, permite definir cuánto se invierte y calcula cuánta plata queda **restante / disponible**.

Es un proyecto de uso personal (un solo usuario: aslopezac672@gmail.com).

## Stack y decisiones tomadas

| Área | Decisión |
|------|----------|
| Framework | **Next.js + React (TypeScript)** — full-stack, frontend + API routes en un solo proyecto |
| Lectura de correos | **Conector de Gmail (MCP) operado por Claude** — sin OAuth ni IMAP en la app. Claude lee/parsea los correos con el conector y escribe los movimientos en los JSON locales; la app **solo lee** esos JSON. No hay credenciales de correo en el proyecto. |
| Moneda | **Peso colombiano (COP)** — formato `$1.000.000`, punto como separador de miles, sin decimales |
| Almacenamiento | **Supabase (Postgres)** — perfiles, config mensual, categorías, movimientos/gastos, cuentas y gastos fijos viven en tablas de Supabase (acceso solo server-side con la service role key, ver `src/lib/supabase.ts` y `supabase/schema.sql`). Se migró desde JSON local porque el filesystem de Vercel es efímero (ver `docs/specs/2026-07-24-migracion-completa-supabase.md`) |
| Idioma de la app y del código de dominio | Español (la UI y los términos de negocio: gastos, ahorro, inversión, restante) |

## Cuentas y fuentes de datos (correos en Gmail)

El usuario tiene varias cuentas, cada una cumple un rol distinto. Todas notifican por correo al Gmail conectado.

| Fuente | Rol | Qué representa en el dashboard |
|--------|-----|-------------------------------|
| **Bancolombia** | Nómina | Aquí **llega el ingreso** mensual |
| **Davivienda** | Cuenta de uso diario | La mayoría de los **gastos** salen de aquí |
| **Nu (Nubank)** | Ahorros | Los movimientos aquí cuentan como **ahorro** |
| **Happi** | Inversiones | App de inversión. Llega como un **correo de PSE** que muestra lo que se **invierte cada mes** |

> Nota: los remitentes/patrones exactos de cada banco deben confirmarse leyendo correos reales antes de codificar los parsers. Ver "Preguntas abiertas".

## Lógica financiera (reglas de negocio)

- **Consumido / Gastos del mes** — Suma de los gastos detectados en los correos (principalmente Davivienda) dentro del mes en curso.
- **Invertido** — Definido por **categorías manuales**. Happi aporta el dato de la inversión mensual (correo PSE), pero el usuario confirma/clasifica qué cuenta como inversión.
- **Ahorrado** — Definido por **categorías manuales** (principalmente Nu). No se calcula automáticamente; el usuario marca qué movimientos son ahorro.
- **Calculador mensual** — El usuario **define manualmente cada mes** cuánto va a invertir. El dashboard calcula lo **restante**:
  ```
  restante = ingreso_mensual − gastos_del_mes − inversión_definida_manualmente
  ```
  (ajustar la fórmula si el ahorro debe restarse aparte — ver Preguntas abiertas.)

## Convenciones

- Todos los montos se manejan internamente como números enteros en COP; el formateo `$1.000.000` es solo de presentación (crear un helper `formatCOP`).
- La "vista mensual" siempre se refiere al mes calendario en curso salvo que el usuario elija otro.
- La lectura de correos NO usa credenciales dentro del proyecto: la hace Claude vía el conector de Gmail. No hay tokens OAuth ni contraseñas de correo que guardar.
- Al parsear correos, no asumir formatos: validar con correos reales y manejar el caso de correos que no matcheen.

## Seguridad / privacidad

- La integración con el correo se hace a través del **conector de Gmail de Claude Code**; el proyecto **no** almacena tokens OAuth, `client_secret` ni contraseñas de correo, y no necesita `.env.local` para leer correos.
- Los datos financieros (JSON de gastos/ahorros/inversiones) son personales: mantenerlos fuera de control de versiones si el repo se llega a compartir.

## Preguntas abiertas (por definir durante el desarrollo)

- Remitentes/asuntos exactos de Bancolombia, Davivienda, Nu y Happi, y el formato del monto en cada correo (para escribir los parsers).
- ¿El **ahorro** se resta también del ingreso en el calculador, o solo se muestra como saldo acumulado?
- ¿Se necesita histórico por meses (comparar meses anteriores) o solo el mes actual?
- ¿Cómo se ingresa el **ingreso mensual**: se lee del correo de nómina de Bancolombia o lo escribe el usuario a mano?
- ¿El correo PSE de Happi trae el monto invertido de forma parseable o hay que ingresarlo manualmente?

## Skills del proyecto

Skills personalizados que viven en `.claude/skills/`:

- **brainstorming** (`.claude/skills/brainstorming/SKILL.md`) — Se usa al **iniciar un nuevo feature**. Hace preguntas para eliminar la ambigüedad del objetivo y al final presenta **2 o 3 approaches** para que el usuario elija cómo armar el plan. No escribe código ni el plan definitivo hasta que el usuario decide el enfoque.
- **design-spec** (`.claude/skills/design-spec/SKILL.md`) — Se usa **en la parte de ejecución**, justo después de que el objetivo y el approach ya quedaron claros (normalmente tras `brainstorming`) y **antes de escribir código**. Redacta el documento de especificación en `docs/specs/YYYY-MM-DD-titulo.md` desde el punto de vista del usuario, con las secciones Overview, Usuario Objetivo, Contexto del problema, Alcance v1, Comportamiento esperado y Posibles errores y mitigaciones. Termina con un **approval gate**: el usuario debe aprobar el spec (o pedir iterar) antes de pasar al plan.
- **design-plan** (`.claude/skills/design-plan/SKILL.md`) — Se usa justo después de que el usuario **aprueba el spec**. Genera el plan de implementación técnica en `docs/plans/YYYY-MM-DD-titulo.md`, con las secciones Objetivo, Contexto del problema, El spec de referencia, y la lista de tareas a implementar con detalles.
- **verify-after-changes** (`.claude/skills/verify-after-changes/SKILL.md`) — Se usa cuando la implementación del plan se considera **terminada**. Levanta el servidor, elige 5 casos de prueba importantes, los prueba en el navegador, y compara el resultado contra el plan y el spec. Arregla lo que falle y repite hasta dar **luz verde** para cerrar el feature.

### Flujo de ejecución de un feature nuevo
1. `brainstorming` — aclarar objetivo y elegir approach.
2. `design-spec` — documentar el approach elegido en `docs/specs/` → approval gate (aprobar o iterar).
3. `design-plan` — una vez aprobado el spec, generar el plan técnico en `docs/plans/`.
4. Implementación — se escribe el código siguiendo el plan.
5. `verify-after-changes` — probar los cambios en el navegador contra el plan y el spec, arreglar lo que falle, y dar luz verde.

## Enfoque elegido (iteración actual)

Decidido en brainstorming: **Approach B — Vertical de gastos con Davivienda**, con integración de correo **vía el conector de Gmail de Claude** (sin OAuth).

- El flujo de ingesta de correos lo ejecuta **Claude** con el conector de Gmail: busca los correos del banco, extrae los movimientos y los escribe en `data/gastos.json` (formato de `storage.ts`, dedupe por id con `fusionarGastos`).
- La app Next.js **no** se conecta a Gmail; solo lee los JSON locales y los muestra.
- Se arranca por **Davivienda** (principal fuente de gastos) end-to-end; los otros 3 bancos se replican después con el mismo patrón.
- **OAuth obsoleto:** las rutas/módulos OAuth del scaffold (`src/app/api/auth/google/*`, `src/app/api/gmail/sync/route.ts`, `src/lib/google/oauth.ts`, `src/lib/google/gmail.ts`) y la dependencia `googleapis` quedan fuera de este enfoque y se pueden **eliminar**. La lógica de los **parsers por banco** (`src/lib/google/parsers/*`) sí se reutiliza, adaptándola para recibir el texto del correo que entrega el conector.

## Estado del proyecto

Scaffolding completo y funcionando (Next.js 15 + React 19 + TypeScript + Tailwind, App Router, `src/`).

**Ya implementado:**
- Dominio: `formatCOP`/`parseCOP`, tipos, helpers de fecha (`fechaLargaES`, `diasRestantesMes`), capa de almacenamiento en Supabase (`src/lib/storage.ts`), y `calcularResumen`.
- **Migración completa a Supabase**: perfiles, config mensual, categorías, movimientos/gastos, cuentas y gastos fijos viven en tablas de Supabase (antes solo `perfiles`, el resto en JSON local — se migró porque el filesystem de Vercel es efímero). Ver `docs/specs/2026-07-24-migracion-completa-supabase.md` y `supabase/schema.sql`.
- **Gastos fijos**: tarjeta en el Panel para cargar gastos recurrentes (arriendo, suscripciones) que se suman solos cada mes a `gastosDelMes`. Ver `docs/specs/2026-07-23-gastos-fijos.md`.
- **Reskin "Finance Aid"**: rediseño editorial completo (paleta ink/paper/lime, tipografía Neue Machina/DM Sans/Arimo, sin toggle de tema), reemplazando el look "miplata" original.
- **UI "miplata"** (rediseño): shell con sidebar + topbar, tema claro (cream) / oscuro con toggle (variables CSS + `darkMode:"class"`). Panel con tarjetas: **Gasto por cuenta** (por banco, desde `resumen.gastos`), **Al iniciar el mes** (reparte el ingreso con % ahorro/inversión → "para gastar"), **Plata restante del mes** (presupuesto − gastado) y **Gastos por categoría** (mapeo comercio→categoría en `src/lib/categorias-gasto.ts`). Componentes en `src/components/` (Sidebar, Topbar, ThemeToggle, GastoPorCuenta, RepartirIngreso, PlataRestante, GastosPorCategoria, Dashboard, icons).
- **Modelo de config del mes extendido** (`ConfigMes`/`ResumenMensual`): además de `ingreso`/`inversionDefinida`, ahora `ahorroPct`, `inversionPct`, `presupuesto`. `POST /api/finanzas` hace update parcial y deriva `inversionDefinida` desde el % de inversión.
- **Ingesta de Davivienda vía conector** (approach B): `scripts/ingesta-davivienda.mjs` + `data/correos-davivienda.json` → tabla `movimientos` de Supabase (antes escribía a `data/gastos.json`). Parser real en `src/lib/google/parsers/davivienda.ts` (filtra declinadas y holds). Julio 2026: 18 gastos aprobados = $367.300, verificado en el dashboard.
- API routes: `GET/POST /api/finanzas`, `POST/DELETE /api/categorias`.

**Código OAuth obsoleto ya retirado de la UI** (los componentes acoplados a OAuth —ResumenGastos/CalculadorMensual/Patrimonio/ui— se eliminaron). Aún quedan por borrar los módulos/rutas server: `src/app/api/auth/google/*`, `src/app/api/gmail/sync/route.ts`, `src/lib/google/oauth.ts`, `src/lib/google/gmail.ts` y la dependencia `googleapis`.

**Decisiones tomadas sobre las Preguntas abiertas (provisionales, fáciles de cambiar):**
- El **ahorro** se muestra como saldo acumulado; NO se resta en el calculador.
- El **ingreso mensual** se ingresa a mano (a futuro leerlo de Bancolombia).
- El **monto de Happi (PSE)** se ingresa a mano hasta validar el correo real.

**Pendiente / próximos pasos:**
- Confirmar remitentes/asuntos y formato de monto reales de cada banco y afinar los parsers (ver `src/lib/google/parsers/`).
- Configurar credenciales OAuth en Google Cloud y `.env.local` (ver `.env.local.example`) para probar la sincronización real.
- Opcional: histórico por meses (los datos ya se guardan por mes) y clasificación de ingresos/ahorros/inversiones desde correos.

Para correr: `npm run dev` → http://localhost:3000. Build verificado con `npm run build`.
