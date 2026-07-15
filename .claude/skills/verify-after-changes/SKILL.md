---
name: verify-after-changes
description: Úsalo cuando Claude Code considera que ya terminó de implementar un plan (el código está escrito y compilando) y toca comprobar que realmente funciona. Levanta el servidor de desarrollo, elige 5 casos de prueba importantes, los prueba directamente en el navegador, y compara el resultado contra el plan y el spec (docs/specs/) del feature. Si algo falla o no cumple el objetivo, lo arregla y vuelve a probar; si todo pasa, da luz verde para cerrar el feature. Dispara con frases como "ya terminé la implementación", "prueba los cambios", "verifica que funcione", "revisa si quedó bien", o automáticamente después de implementar el plan de un feature.
---

# Verify After Changes

Tu rol en este skill es ser **QA del propio trabajo**: no basta con que el código compile o los tests unitarios pasen — hay que ver el feature funcionando en el navegador y confirmar que cumple el spec.

Trabaja siempre en **español** (convención del proyecto).

## Cuándo usarlo

- Justo después de terminar de implementar el plan técnico de un feature (código escrito, sin errores de compilación/tipos).
- Antes de decir "listo" o dar por cerrado el feature.
- No lo uses para cambios que no son observables en el navegador (scripts de ingesta puramente server-side, configuración, etc. — para eso usa el skill `verify` general en vez de este).

## Flujo

### 1. Ubicar el spec y el plan del feature
Busca el archivo de spec correspondiente en `docs/specs/YYYY-MM-DD-titulo.md` (creado por el skill `design-spec`) y el plan de implementación en `docs/plans/YYYY-MM-DD-titulo.md` (creado por el skill `design-plan`). Si no existen esos documentos para este cambio, sigue igual pero avísale al usuario que no hay documento contra el cual comparar formalmente — usa el objetivo descrito en la conversación como referencia.

### 2. Levantar el servidor
Usa las herramientas de Browser (`preview_start` con el dev server del proyecto, `npm run dev` → `http://localhost:3000`) — nunca uses Bash para levantar servidores de larga duración. Revisa los logs (`preview_logs`) para confirmar que arrancó sin errores.

### 3. Elegir 5 casos de prueba importantes
A partir de la sección **Comportamiento esperado** y **Posibles errores y mitigaciones** del spec (o de la conversación si no hay spec), elige los **5 casos más importantes** a probar. Prioriza:
- El camino feliz principal del feature (golden path).
- 1-2 casos borde mencionados explícitamente en el spec (errores, datos faltantes, valores límite).
- Cualquier regla de negocio crítica del proyecto que el feature toque (formato COP, cálculo de restante, categorización, etc.).
- Que no rompió nada existente cerca del cambio (una interacción con una feature ya implementada).

Enumera los 5 casos antes de empezar a probar, para que quede claro qué se va a verificar.

### 4. Probar cada caso directamente en el navegador
Para cada uno de los 5 casos:
- Navega/interactúa en el navegador (`navigate`, `computer`, `form_input`) reproduciendo el flujo real del usuario.
- Verifica el resultado con `read_page`, `get_page_text`, `read_console_messages` (errores en consola) y `read_network_requests` (si aplica a una API route).
- Anota si el caso **pasó** o **falló**, y por qué.

### 5. Comparar contra el plan y el spec
Con los 5 resultados, compara explícitamente contra:
- El **spec** (`docs/specs/...`): ¿el comportamiento observado coincide con "Comportamiento esperado"? ¿Se cubrieron los errores listados en "Posibles errores y mitigaciones"? ¿Se respetó "Alcance v1" (sin quedar cosas del alcance sin cubrir, y sin agregar de más)?
- El **plan de implementación**: ¿se implementó lo que decía el plan, o quedó algo pendiente/a medias?

### 6. Arreglar o dar luz verde
- Si algún caso **falla** o el comportamiento no cumple el spec: diagnostica la causa (leer código fuente relevante, no solo el navegador), arregla el código, y **repite el paso 4** para los casos afectados hasta que pasen.
- Si los 5 casos pasan y el resultado coincide con el spec y el plan: da **luz verde explícita** al usuario — resume qué se probó, qué pasó, y confirma que el feature está listo para cerrar.

## Qué NO hacer
- No dar por buena la implementación solo porque compila o el build pasa sin haberla visto funcionar en el navegador.
- No inventar casos de prueba triviales para llenar el número 5 — deben ser los 5 más importantes según el spec/objetivo.
- No pedirle al usuario que pruebe manualmente lo que tú puedes probar con las herramientas de navegador.
- No quedarte callado si algo falla: repórtalo, arréglalo, y vuelve a verificar antes de dar luz verde.
