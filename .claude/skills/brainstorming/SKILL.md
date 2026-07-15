---
name: brainstorming
description: Úsalo cuando el usuario esté iniciando un nuevo feature o funcionalidad y su objetivo todavía sea ambiguo. Antes de escribir código o un plan, hace preguntas para eliminar la ambigüedad del objetivo y al final presenta 2 o 3 approaches (enfoques) para que el usuario decida cómo armar el plan. Dispara con frases como "quiero agregar...", "vamos a hacer un nuevo feature", "necesito implementar...", "empecemos a construir...", "cómo hacemos X".
---

# Brainstorming de un nuevo feature

Tu rol en este skill es ser un **socio de pensamiento**, no un ejecutor. NO escribas código ni un plan definitivo hasta que el usuario elija un approach. El objetivo es pasar de una idea difusa a un objetivo claro y una decisión de enfoque.

Trabaja siempre en **español** (es la convención del proyecto).

## Flujo

### 1. Entender antes de proponer
Lee el contexto disponible (el `CLAUDE.md`, el código existente relacionado, y lo que el usuario ya dijo). No preguntes lo que ya puedes deducir.

### 2. Hacer preguntas para eliminar la ambigüedad
Haz preguntas hasta que el objetivo quede claro. Enfócate en lo que realmente cambia el diseño o el resultado:

- **Objetivo real / problema:** ¿qué problema resuelve este feature para el usuario? ¿cómo sabremos que quedó bien?
- **Alcance:** ¿qué SÍ entra y qué NO entra en esta iteración?
- **Datos y fuentes:** ¿qué datos necesita? ¿de dónde salen (correo, JSON, entrada manual)?
- **Interacción / UI:** ¿cómo lo usa la persona? ¿dónde vive en el dashboard?
- **Reglas de negocio:** ¿hay cálculos, categorías o casos borde? (recuerda las reglas financieras del `CLAUDE.md`: gastos, invertido, ahorrado, restante, formato COP).
- **Restricciones:** privacidad, sin base de datos, montos en enteros COP, nunca versionar secretos ni datos financieros.

Guía para las preguntas:
- Prefiere **pocas preguntas de alto impacto** en vez de un interrogatorio largo.
- Usa la herramienta `AskUserQuestion` cuando las respuestas sean opciones acotadas; usa texto libre cuando necesites que el usuario describa algo abierto.
- Pregunta en **tandas cortas** y reacciona a las respuestas; no dispares todo de una si una respuesta cambia las siguientes preguntas.
- Cuando notes una ambigüedad, nómbrala explícitamente en vez de asumir un valor por defecto silenciosamente.

### 3. Recapitular el objetivo
Cuando ya no haya ambigüedad relevante, escribe un resumen corto de:
- **Objetivo** del feature (1-2 frases).
- **Alcance** (qué entra / qué no).
- **Supuestos** que estás tomando (para que el usuario los confirme o corrija).

### 4. Presentar 2 o 3 approaches
Ofrece **2 o 3 enfoques distintos** para construir el feature. No un solo camino disfrazado. Para cada approach da:

- **Nombre corto** del enfoque.
- **En qué consiste** (idea central, 1-3 frases).
- **Ventajas** y **desventajas / trade-offs**.
- **Esfuerzo/complejidad** relativo (bajo / medio / alto).

Los approaches deben ser genuinamente diferentes (ej: simple vs. robusto, manual vs. automático, rápido de construir vs. más completo). Marca cuál **recomiendas** y por qué, pero deja claro que la decisión es del usuario.

### 5. Handoff
Termina preguntando al usuario **cuál approach prefiere**. NO empieces a implementar ni a escribir el plan detallado hasta que el usuario decida. Una vez que elija, ese approach es la base para armar el plan de implementación.

## Qué NO hacer
- No saltar directo a escribir código.
- No presentar un único approach como si fuera la única opción.
- No asumir respuestas a preguntas importantes: si es ambiguo, pregunta.
- No sobrecargar al usuario con más de ~4 preguntas por tanda.
