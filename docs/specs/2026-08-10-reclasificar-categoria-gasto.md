# Reclasificar la categoría de un gasto detectado

## Overview

Hoy la categoría de cada gasto (Transporte, Restaurantes, Mercado, Suscripciones, Ropa, Otros) se asigna sola por un heurístico de palabras clave sobre el comercio, y no hay forma de corregirla cuando se equivoca. Este feature agrega una acción en "Movimientos" para corregir la categoría de un gasto puntual, con dos reglas: la corrección se recuerda para ese mismo comercio (pasado y futuro), y si ninguna categoría existente encaja, se puede crear una nueva.

## Usuario Objetivo

El dueño del proyecto (aslopezac672@gmail.com), revisando "Movimientos" o "Gastos por categoría" después de sincronizar sus correos, al notar que uno o varios gastos quedaron en la categoría equivocada (por ejemplo, un comercio nuevo que el heurístico no reconoce y cae en "Otros"), y quiere corregirlo sin tener que hacerlo de nuevo cada mes que ese mismo comercio vuelva a aparecer.

## Contexto del problema

Actualmente:
- La categoría de un gasto se calcula 100% por un heurístico de palabras clave sobre la descripción/comercio (`categoriaDeComercio`) — no se guarda en ningún lado, se recalcula cada vez que se muestra.
- Si un comercio no matchea ninguna regla, cae en "Otros" sin forma de corregirlo. Esto afecta tanto la tarjeta "Gastos por categoría" del Panel como la lista "Movimientos".
- El único precedente de reclasificación manual es "Marcar como gasto fijo" (`docs/specs/2026-07-30-reclasificar-gasto-a-fijo.md`), que saca el gasto de "Movimientos" por completo — no aplica aquí, porque el gasto sigue siendo un gasto variable del mes, solo que mal categorizado.
- Con Gmail ya sincronizando Davivienda y Bancolombia automáticamente (manual + cron diario), este problema se repite mes a mes para los mismos comercios mal categorizados si no hay forma de que la corrección se "pegue".

## Alcance v1

**Incluye:**
- En "Movimientos", cada gasto individual (dentro de una categoría expandida) tiene una acción para corregir su categoría, junto a la acción existente "Marcar como gasto fijo".
- Al corregir, se puede elegir entre las 6 categorías actuales (Transporte, Restaurantes, Mercado, Suscripciones, Ropa, Otros) o crear una categoría nueva (nombre y, opcionalmente, un emoji).
- La corrección se recuerda **por comercio**: se aplica automáticamente a todos los gastos —los que ya existen y los que se detecten después, por sync manual o por el cron diario— cuya descripción coincida exactamente con la del gasto corregido (sin distinguir mayúsculas/minúsculas).
- El resultado se refleja tanto en "Movimientos" como en "Gastos por categoría" del Panel, porque ambas vistas comparten la misma agrupación.
- Si se crea una categoría nueva con un nombre que ya existe (sin distinguir mayúsculas/minúsculas, sea una de las 6 originales o una creada antes), no se duplica: se reutiliza la categoría existente con ese nombre.

**Explícitamente fuera de v1:**
- No hay forma de editar o borrar una categoría nueva ya creada — si se creó con el emoji o nombre equivocado, queda así (se puede corregir el gasto a otra categoría, pero la categoría creada en sí no se administra).
- No hay "deshacer" una corrección — si el usuario se equivoca de categoría, simplemente vuelve a corregir el gasto a la categoría que quería.
- El match de comercio para "recordar" la corrección es exacto (ignorando mayúsculas/minúsculas) — no hay coincidencia aproximada. Si el mismo comercio aparece con textos ligeramente distintos entre correos (por ejemplo, cambia una referencia o un dato variable dentro de la descripción), no se reconoce como el mismo comercio y hay que corregirlo de nuevo.
- No se toca el heurístico de categorías por defecto (`categoriaDeComercio`) — sigue siendo el fallback para comercios que nunca se corrigieron a mano.
- No aplica a "Gastos fijos" (esos ya tienen su propio flujo, sin categorías) ni a los movimientos de ahorro/inversión (Nu, Happi), que no pasan por "Gastos por categoría".

## Comportamiento esperado

**Corregir la categoría de un gasto:**
1. El usuario entra a "Movimientos", expande una categoría, y ve junto a cada gasto la acción para corregir su categoría (además de "Marcar como gasto fijo").
2. Al usarla, ve las 6 categorías actuales para elegir, más la opción de crear una nueva (con nombre y emoji opcional).
3. Al confirmar una categoría (existente o nueva), el gasto se recalcula al instante: desaparece de su categoría anterior y aparece en la nueva, tanto en "Movimientos" como en "Gastos por categoría" del Panel.
4. Cualquier otro gasto ya existente con la misma descripción exacta (mismo comercio) también pasa a la categoría corregida de inmediato, sin que el usuario tenga que repetir la acción gasto por gasto.

**Sincronización futura (Gmail manual o cron diario):**
1. Cuando se detecta un gasto nuevo cuya descripción coincide exactamente (sin distinguir mayúsculas/minúsculas) con un comercio ya corregido antes, aparece directamente en la categoría corregida — no en la que hubiera asignado el heurístico por defecto.
2. El usuario no tiene que hacer nada para que esto pase: es automático desde que existe al menos una corrección previa para ese comercio.

**Crear una categoría nueva:**
1. Si ninguna de las 6 categorías encaja, el usuario puede escribir el nombre de una nueva (y opcionalmente un emoji) en el momento de corregir un gasto.
2. Esa categoría queda disponible de ahí en adelante para corregir otros gastos, junto con las originales.
3. Si el usuario intenta crear una categoría con un nombre que ya existe, no se crea una duplicada: el gasto queda clasificado en la categoría existente con ese nombre.

**Relación con el resto del dashboard:**
1. "Gastos por categoría" (Panel) y "Movimientos" siempre muestran la categoría corregida cuando existe una — el heurístico automático solo decide para comercios que nunca se corrigieron.
2. El total de gastos del mes, "Plata restante" y el resumen general no cambian por esto — solo cambia en qué categoría se agrupa visualmente cada gasto.

## Posibles errores y mitigaciones

- **Corregir un gasto que ya fue borrado o modificado por otra pestaña** (por ejemplo, alguien lo marcó como fijo al mismo tiempo): la acción falla con un error explícito, sin romper la vista; el usuario puede refrescar para ver el estado real.
- **Crear una categoría con nombre vacío**: se rechaza con un mensaje claro, no se guarda una categoría sin nombre.
- **Crear una categoría con un nombre que ya existe** (comparando sin mayúsculas/minúsculas): no es un error — el gasto se clasifica en la categoría existente, como si el usuario la hubiera elegido de la lista.
- **Dos comercios con nombres parecidos pero no idénticos** (ej. "UBER *TRIP" vs "UBER EATS"): se tratan como comercios distintos — corregir uno no afecta al otro. Es un caso borde aceptado, igual que ya pasa con el matching de "gastos fijos".
- **El gasto no tiene descripción** (poco común, pero posible si un correo no trae comercio): se puede corregir igual ese gasto puntual, pero al no tener descripción no hay "comercio" que recordar para futuros gastos — la corrección no se propaga a otros sin descripción.
- **La descripción es un texto genérico, no un comercio real** (ej. "Transferencia", que Bancolombia usa como *fallback* cuando no logra capturar el destinatario — ver `src/lib/google/parsers/bancolombia.ts`): muchos gastos sin relación entre sí comparten ese mismo texto. Corregir uno de esos gastos **no** se propaga a los demás con la misma descripción genérica — solo aplica a ese movimiento puntual, igual que un gasto sin descripción. (Encontrado en producción el 2026-08-11: una corrección se había propagado por error a 21 transferencias distintas antes de este ajuste.)
