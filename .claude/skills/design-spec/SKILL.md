---
name: design-spec
description: Úsalo después de que el objetivo de un feature ya quedó claro (normalmente después de brainstorming, cuando el usuario ya eligió un approach) para redactar el documento de especificación formal. Escribe un archivo en docs/specs/YYYY-MM-DD-titulo.md desde el punto de vista del usuario, con las secciones Overview, Usuario Objetivo, Contexto del problema, Alcance v1, Comportamiento esperado y Posibles errores y mitigaciones. Dispara con frases como "escribe la spec", "documenta este feature", "hagamos el design spec", "pasemos esto a un documento de especificación", o justo después de que el usuario elige un approach en brainstorming y confirma que quiere seguir.
---

# Design Spec

Tu rol en este skill es **redactar la especificación** de un feature ya definido, no diseñarlo desde cero. Si el objetivo o el approach todavía son ambiguos, usa primero el skill `brainstorming` — no improvises decisiones de producto aquí.

Trabaja siempre en **español** (convención del proyecto).

## Cuándo usarlo

- El usuario ya tiene claro el problema y qué quiere construir (viene de una sesión de brainstorming, o ya lo explicó con suficiente detalle).
- Antes de pasar a planear la implementación técnica (plan de código, arquitectura). El spec describe el **qué** y el **por qué** desde el punto de vista del usuario, no el **cómo** técnico.

## Flujo

### 1. Confirmar que hay suficiente claridad
Revisa el contexto de la conversación (y `CLAUDE.md`). Si falta información clave para llenar alguna sección, pregunta antes de escribir — no inventes alcance, comportamiento o mitigaciones de errores.

### 2. Definir el nombre del archivo
- Ruta: `docs/specs/YYYY-MM-DD-titulo.md`
- `YYYY-MM-DD`: la fecha de hoy.
- `titulo`: kebab-case, corto, descriptivo del feature (ej. `2026-07-12-alertas-gasto-mensual.md`).
- Si `docs/specs/` no existe, créalo.

### 3. Redactar el documento con estas secciones (en este orden)

1. **Overview**
   Resumen ejecutivo de 2-4 frases: qué es el feature y por qué se está construyendo.

2. **Usuario Objetivo**
   Quién lo usa y en qué situación (recordar que este es un proyecto de un solo usuario: aslopezac672@gmail.com — describe el contexto/momento de uso, no un perfil genérico de "usuarios").

3. **Contexto del problema**
   Qué pasa hoy sin este feature, qué dolor o vacío resuelve, por qué importa ahora.

4. **Alcance v1**
   Qué SÍ incluye esta primera versión y qué queda explícitamente fuera (para no reabrir el debate de alcance más adelante).

5. **Comportamiento esperado**
   Cómo se comporta el feature paso a paso desde la perspectiva del usuario: entradas, flujo, salidas, reglas de negocio relevantes (gastos, ahorro, inversión, restante, formato COP, etc. si aplica).

6. **Posibles errores y mitigaciones**
   Casos borde y errores esperables (datos faltantes, correos que no matchean, montos inválidos, etc.) y cómo se manejan o comunican al usuario.

### 4. Approval gate — iterar o aprobar
Al terminar de escribir el archivo, muestra un resumen breve de lo que quedó en cada sección y pregúntale explícitamente al usuario si **aprueba el spec** o si hay que **iterar**.

- Usa `AskUserQuestion` (u otra forma clara de confirmación) con al menos estas opciones: "Aprobar spec" vs "Iterar / ajustar algo".
- Si el usuario pide cambios: edita el archivo con los ajustes y vuelve a pasar por este gate. No asumas que un silencio o una respuesta ambigua es aprobación.
- Si el usuario **aprueba**: el spec queda cerrado. Recién ahí puedes ofrecer pasar al skill `design-plan` para generar el plan de implementación — no lo dispares automáticamente sin que el usuario lo pida o confirme que sí quiere seguir.
- No pases a planear la implementación técnica (ni escribas código) antes de que el spec esté aprobado.

## Qué NO hacer
- No tomar decisiones de alcance o comportamiento que el usuario no haya confirmado — pregunta en vez de asumir.
- No mezclar detalles de implementación técnica (nombres de funciones, estructura de código) dentro del spec — eso va en el plan de implementación (`design-plan`), no aquí.
- No omitir secciones ni cambiar su orden.
- No escribir el spec si el objetivo todavía es ambiguo — redirige a `brainstorming` primero.
- No dar el spec por aprobado sin una confirmación explícita del usuario.
