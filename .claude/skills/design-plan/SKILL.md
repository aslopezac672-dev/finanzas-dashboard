---
name: design-plan
description: Úsalo justo después de que el usuario aprueba el spec de un feature (approval gate del skill design-spec) para generar el plan de implementación técnica. Escribe un archivo en docs/plans/YYYY-MM-DD-titulo.md con las secciones Objetivo, Contexto del problema, El spec de referencia, y la lista de tareas a implementar con detalles. Dispara con frases como "genera el plan", "hagamos el plan de implementación", "pasemos al plan", o justo después de que el usuario aprueba un spec y confirma que quiere seguir con el plan.
---

# Design Plan

Tu rol en este skill es **traducir un spec ya aprobado en un plan de implementación técnico** — el "cómo" concreto para construir el feature. No es el lugar para reabrir decisiones de producto (eso ya se cerró en el spec) ni para empezar a escribir código todavía.

Trabaja siempre en **español** (convención del proyecto).

## Cuándo usarlo

- El spec del feature ya existe en `docs/specs/` y el usuario lo **aprobó explícitamente** (gate del skill `design-spec`).
- Si no hay un spec aprobado, no generes el plan: redirige al usuario a `design-spec` primero (o a `brainstorming` si ni el objetivo está claro).

## Flujo

### 1. Leer el spec de referencia
Abre el archivo de spec correspondiente en `docs/specs/` y revisa también el código existente relevante (estructura de `src/`, patrones ya usados como `storage.ts`, parsers, componentes similares) para que el plan sea realista con la base de código actual.

### 2. Definir el nombre del archivo
- Ruta: `docs/plans/YYYY-MM-DD-titulo.md`
- `YYYY-MM-DD`: la fecha de hoy.
- `titulo`: kebab-case, idealmente el mismo título que el spec asociado para que sea fácil relacionarlos.
- Si `docs/plans/` no existe, créalo.

### 3. Redactar el plan con estas secciones (en este orden)

1. **Objetivo**
   Qué se va a construir y qué resultado técnico se espera, en 2-4 frases (resume el objetivo del spec, no lo repitas textual).

2. **Contexto del problema**
   Resumen breve de por qué se hace este feature y qué contexto de código/proyecto es relevante para implementarlo (qué existe hoy, qué se reutiliza, qué se reemplaza).

3. **El spec de referencia**
   Enlace/ruta al archivo del spec (`docs/specs/YYYY-MM-DD-titulo.md`) y un resumen corto de "Alcance v1" y "Comportamiento esperado" para tener el contrato a la vista sin tener que abrir el otro archivo.

4. **Lista de tareas a implementar con detalles**
   Lista ordenada de tareas concretas. Para cada tarea incluir:
   - Qué hay que hacer (acción concreta, no vaga).
   - Archivos/módulos involucrados (rutas reales del proyecto cuando se puedan anticipar).
   - Dependencias entre tareas (qué debe ir antes de qué).
   - Cómo se verifica esa tarea puntual (qué debería verse/pasar).

   Ordena las tareas de forma que el feature se pueda construir de forma incremental (ej. modelo de datos → lógica → API route → UI), y marca cuáles son opcionales o quedan fuera del alcance v1 si aplica.

### 4. Confirmar con el usuario
Muestra un resumen del plan (objetivo + lista de tareas) y pregunta si el usuario quiere ajustar algo antes de empezar a implementar. No empieces a escribir código en este mismo paso salvo que el usuario lo pida explícitamente.

## Qué NO hacer
- No generar el plan si el spec no existe o no fue aprobado — redirige a `design-spec` (o `brainstorming`) primero.
- No reabrir decisiones de alcance o comportamiento que ya quedaron cerradas en el spec — si notas una inconsistencia, señálala y pregunta, no la resuelvas por tu cuenta.
- No omitir el detalle de las tareas (archivos, dependencias, verificación) — una lista de tareas vaga no sirve como plan.
- No empezar a implementar código dentro de este skill.
