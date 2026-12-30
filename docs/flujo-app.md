# Flujo de Spotter

**Última revisión: 2026-11-12** (un solo festejo al terminar la semana, la propuesta sin pestaña Avisos y el peso fuera de "Cerrar semana"; antes: reabrir un día lo deja sin hacer, "Seguir entrenando" en la tarjeta del día empezado, cronómetro de la entrada en calor y del cardio, festejo del día en Inicio, tabla de series sin lápiz y detener, retomar o reiniciar el día; antes: solo se continúa la rutina más reciente, Resúmenes por fecha con el botón de período y "Cómo te fue" con "Mixto"; antes: R36 con el peso sugerido calculado por el código y la estructura del día como aviso; antes: radar de series por músculo y mini barra de entrenamiento en curso; antes: split elegido, duración informativa y reparto actual de las series; antes: franja oscura, Perfil con pestaña Cuenta, logo nuevo, Entrenar con franja amarilla, asistentes de una pregunta, navegación con tres botones, Inicio con "Hoy te toca", Progreso con calendario y fecha de nacimiento).

Este documento describe cómo se usa la aplicación de principio a fin. Es la base para definir las pantallas, la API y el modelo de datos. Las decisiones de producto reflejadas acá las tomó el usuario; lo que se descartó figura marcado y los puntos abiertos están al final.

## Resumen en pasos

1. La persona se **registra** con su nombre, correo y contraseña; la app le manda un enlace por correo y, **al tocarlo, se crea la cuenta** y entra directo al asistente del perfil (decisión 81). Si olvida la contraseña, "¿Olvidaste tu contraseña?" le manda otro enlace a su correo verificado para elegir una nueva.
2. Completa su **perfil** en un asistente de una pregunta por pantalla (nombre, fecha de nacimiento, peso, altura, sexo, limitaciones y aviso legal).
3. Toca **"Generar rutina"**: en el asistente, al empezar una rutina nueva elige objetivo, nivel, días y estructura (split); al continuar puede ajustar días y split compatibles. La IA arma esa semana. La persona también puede armar la suya sin IA (ver "Rutina manual", decisión 164).
4. Revisa la propuesta (un día por vez) y la **acepta o la descarta**. Al aceptar, la semana queda activa.
5. La semana se organiza en días: **Día 1, Día 2, Día 3**... La persona entrena a su ritmo: desde Inicio o Entrenar toca **"Empezar día N"** y avanza un ejercicio a la vez.
6. En cada día marca lo que hizo (o corrige lo realizado) y cierra con **"Día completado"**, que la lleva a Inicio.
7. Cuando ella decide, toca **"Cerrar semana"**: la IA compara lo planificado con lo real y propone la semana siguiente, que ella acepta o descarta.
8. Vuelve al paso 5. Puede ver cómo le fue en **Progreso** (resúmenes, series por músculo, mapa muscular, evolución por ejercicio, calendario y cuerpo).

## Diagrama

```mermaid
flowchart TD
    A[Registro / Login] --> B[Asistente del perfil<br/>7 pasos, se guarda al terminar]
    B --> H[Inicio]
    H --> C[Asistente de rutina nueva<br/>objetivo, nivel y días]
    H --> D[Continuar una rutina<br/>solo confirma los días]
    C --> E[La IA arma la semana]
    D --> E
    E --> J{Revisa la propuesta<br/>un día por vez}
    J -->|Descarta| H
    J -->|Acepta| I[Semana activa]
    I --> K[Empezar día N<br/>un ejercicio a la vez]
    K --> L[Día completado]
    L --> H
    H --> P{¿Cerrar la semana?}
    P -->|Todavía no| K
    P -->|Sí, botón| Q[Cerrar semana<br/>aunque falten días,<br/>con comentario opcional]
    Q --> R[La IA compara lo planificado<br/>con lo real y propone]
    R --> J
    H --> G[Progreso<br/>un índice y una pantalla por estadística]
```

## Objetivos

La persona elige uno **al empezar cada rutina** (no está en el perfil). Sin objetivo y nivel no se genera nada. Al continuar una rutina existente, la semana siguiente hereda los de esa rutina (quedan fijos).

| Objetivo | Qué prioriza la IA |
|---|---|
| Ganar masa muscular | Volumen moderado-alto, rangos de repeticiones medios, progresión gradual de carga |
| Ganar fuerza | Cargas altas con pocas repeticiones, ejercicios básicos, descansos largos |
| Perder grasa | **Más cardio y menos fuerza**: la fuerza se mantiene en el mínimo (al menos 2 días por semana) y el resto se completa con cardio. La alimentación queda fuera de la app |
| Mantenerme activo | Rutinas equilibradas de cuerpo completo y variedad, con progresión suave |

Cada objetivo tiene su **ícono** (decisión 68) y cada nivel su dibujo de discos de pesas.

## El perfil

Se completa una sola vez, justo después de registrarse, y se edita después. El nivel y el objetivo no van acá: se eligen al empezar cada rutina. El equipamiento no se pregunta: se da por hecho un gimnasio completo.

### Asistente de creación (una pregunta por pantalla)

| Paso | Qué se pide | Cómo |
|---|---|---|
| 1 | Nombre | Campo de texto; viene el de la cuenta |
| 2 | **Fecha de nacimiento** | Tres ruedas (día, mes y año) y debajo "Tenés N años". La edad se **calcula** y es la que se muestra y la que recibe la IA. Entre 14 y 100 años |
| 3 | Peso | Regla horizontal, de a 0,1 kg (también − y +) |
| 4 | Altura | Regla vertical a la derecha, valor creciendo hacia arriba |
| 5 | Sexo | Tres opciones con dibujo; hay que elegir una |
| 6 | Lesiones o limitaciones | Texto libre, opcional ("Saltar") |
| 7 | Antes de empezar | La primera capa de información y dos casillas sin marcar, las dos obligatorias: el aviso legal ("no es consejo médico") y el consentimiento de datos de salud (decisión 138) |

- Cada paso tiene un botón **Continuar**, una flecha para volver y una barrita de avance.
- **El perfil se guarda en el servidor recién en el último paso** ("Terminar"). Mientras tanto, el avance queda como **borrador en el navegador** (por usuario, hasta 7 días): si se cierra la pestaña o se corta la conexión, se retoma en el mismo paso con lo que ya se había puesto. No guarda el tilde del aviso legal (se acepta de nuevo al final) y se borra al terminar. Es por dispositivo: en otro aparato se empieza de cero.
- Al terminar, lleva a Inicio.

### Ver y editar
El perfil muestra una **franja oscura** con el nombre y el correo, y tarjetas con los datos. Cada lápiz abre **solo los pasos de esa tarjeta**, con el dato actual ya puesto, y tiene **Cancelar**:

- Nombre → un paso.
- "Tu cuerpo" → fecha de nacimiento, peso, altura y sexo.
- "Lesiones o limitaciones" → un paso.

**Aviso legal (decisión 138):** la página pública `/aviso-legal` se abre desde el pie de Bienvenida, Login y Registro y desde Perfil › Cuenta. Para usar Spotter hay que tener 18 años o más. El último paso del perfil pide aceptar el aviso y, aparte, el consentimiento de datos de salud; las cuentas que no aceptaron la versión vigente ven una pantalla para aceptar antes de seguir (o borrar la cuenta). En Perfil › Cuenta, "Legal y privacidad" muestra el aviso aceptado y permite retirar o volver a dar el consentimiento; sin consentimiento, "Generar rutina" no anda. "Recordarme" del login viene sin tildar. El Perfil tiene dos pestañas (decisión 75): **Perfil** (nombre, cuerpo, limitaciones) y **Cuenta** (correo, **Cambiar contraseña**, **Cambiar correo**, **Borrar cuenta** y **Cerrar sesión**). **Cambiar contraseña** ya funciona (decisión 80; si se olvidó, la recuperación por correo está en el login, decisión 81): se abre en la misma tarjeta, pide la actual y la nueva dos veces, y al guardar cierra las sesiones de los otros aparatos. **Cambiar correo** funciona (decisión 97): pide el correo nuevo y la contraseña, manda un enlace al correo nuevo y, al tocarlo, cambia el correo y cierra todas las sesiones; se entra de nuevo con el correo nuevo. **Borrar cuenta** funciona (decisión 96): abre un recuadro que pide la contraseña y borra al instante la cuenta y todo lo suyo, sin vuelta atrás.

## Rutina manual (decisión 164)
Se abre con **"Rutina manual"** desde Inicio (o Entrenar, sin semana en curso), aparte de "Rutina con IA". Es una planilla (`/rutina/armar`) que empieza con el Día 1 vacío y no pregunta objetivo, nivel ni días:
- **Agregar día** suma días hasta 7; **Quitar día** los saca (pide confirmación si tiene ejercicios).
- **Agregar ejercicio:** buscador y filtro por músculo sobre todo el catálogo. Después se cargan series, repeticiones (o minutos o segundos), peso opcional y descanso.
- **Tocar un ejercicio** de la planilla abre sus números, y ahí también se sube, se baja o se quita.
- **Guardar rutina** pide al menos un ejercicio por día, crea la semana y lleva a Entrenar. No hay avisos ni revisión.
- Lo que queda a medias se guarda 7 días en ese aparato. **Descartar rutina** lo borra, con confirmación.

No llama a la IA en ninguna de sus semanas (decisión 162). Al cerrar una, **"Armar la semana siguiente"** abre la misma planilla (`/rutina/armar?continuar=ID`) con la semana anterior copiada, el peso que levantó de verdad y, en cada ejercicio, "Semana pasada: …".

## Generar rutina

### El asistente
Se abre con **Generar rutina** (Inicio o Entrenar, sin semana activa) o con **Nueva rutina** (Inicio o Rutinas). Una pregunta por pantalla, con **Cancelar** arriba a la derecha en todos los pasos:

1. **Qué hacer** (solo si ya tiene rutinas): continuar una rutina existente o empezar una nueva.
2. **Objetivo** (rutina nueva): cinco opciones con su ícono.
3. **Nivel** (rutina nueva): principiante, intermedio o avanzado.
4. **Días por semana**: principiante **2 o 3** (R12) y el resto **de 2 a 6** (R11); las opciones que no corresponden aparecen apagadas. Va al final porque depende del nivel. Al continuar una rutina viene marcado el valor anterior y se puede cambiar (decisión 52).
5. **Generar**: la IA arma la semana. Continuar una rutina permite revisar los días y el split compatibles, que aparecen seleccionados.

**Si ya hay una semana en curso**, "Nueva rutina" no abre el asistente: avisa "Tenés una semana en curso. Para empezar una rutina nueva, primero cerrá la semana en curso desde Entrenar", con **Ir a Entrenar**. No se puede tener otra rutina en espera ni pausar la semana: se descartó (decisión del 2026-10-15). Para cambiar de rutina se cierra la semana, que se puede reabrir, y se empieza otra.

### Mientras la IA trabaja
La llamada a Gemini puede tardar de 10 a 90 segundos. Una **pantalla completa de carga** ("Armando tu semana") tapa todo, incluida la barra de abajo, y **no tiene botón de salir** (decisión 67): una sola generación a la vez por persona. Si pasa de 2 minutos, la app corta la espera y muestra un error. Cada llamada cuenta en el tope diario.

**Si algo sale mal** (decisión 129), la pantalla de carga se convierte en una pantalla de error con un mensaje según el motivo, que el servidor manda en el encabezado `X-Error-Code`:

- **La IA no respondió o está saturada** (502, `ia_no_respondio`): "La IA está con mucha demanda", con "Probar de nuevo" y "Volver".
- **Tope por minuto** (429, `tope_minuto`): "Un respiro y seguimos", con una cuenta de 1:00; "Probar de nuevo" se habilita al terminar.
- **Tope del día** (429, `tope_dia`): "Por hoy la IA descansa", con la hora local en que se reinicia (medianoche del Pacífico) y "Volver al inicio".
- **La rutina no pasó las reglas** tras el reintento (502, `reglas`): "No salió una rutina que cumpla todo", con los motivos técnicos plegados en "Ver detalle", "Probar de nuevo" y "Cambiar la estructura".
- **Sin conexión** (el pedido no llegó): "Sin conexión", con "Probar de nuevo" y "Volver".

"Probar de nuevo" lo toca siempre la persona: no hay reintentos automáticos. Lo elegido no se pierde: queda marcado en el asistente y además se guarda en el navegador (por usuario, 2 días), así que la próxima vez el asistente se abre en el último paso con todo marcado; se borra al generar bien o al tocar Cancelar. Los demás errores siguen como un mensaje dentro del asistente: falta el perfil, ya hay una semana activa o una generación en curso (409), o la IA no está configurada (503).

### Cómo elige los ejercicios (catálogo con RAG, decisiones 58 y 67)

1. **Se eligen los candidatos:** el código descarta los de un nivel más alto y el cardio donde no corresponde; pgvector ordena por similitud y se toman hasta 6 por grupo muscular. Las lesiones no entran en la consulta (las razona la IA con el perfil).
2. **La IA arma la semana** con esa lista, y el código pone nombre y etiquetas del catálogo y rechaza lo que no esté (con un reintento).
3. **La propuesta se ve un día por vez.** Cada ejercicio desplegado tiene **Cambiar ejercicio**: alternativas del catálogo (mismo músculo y tipo, de tu nivel, que no estén en la semana); al elegir, se cambia en todos los días donde aparece, se copian series y repeticiones y el peso queda en blanco. Solo en la propuesta pendiente (decisión 65). Arriba de los días van el resumen y las notas de la IA; los avisos del código no se muestran (decisión 134). En una semana nueva hay dos pestañas, Semana y Cambios.
4. **Aceptar** muestra "Tu semana N ya está lista" con **Comenzar entrenamiento** y **Ver mi rutina**.

## La semana y los días

### La semana es un ciclo
La semana no está atada al calendario: empieza cuando la persona la activa y termina cuando la cierra con el botón. Si tarda más de siete días, sigue siendo la misma semana. Solo hay **una semana activa a la vez**; las anteriores se conservan como historial.

### Cuántos días tiene la semana
**Los elige la persona** (decisión 52): al generar, es obligatorio. La IA arma **exactamente** esa cantidad y el código lo comprueba (si no, reintenta). También se elige una estructura compatible (decisión 91) y el código comprueba la compatibilidad; si un día no trabaja los grupos de su foco, pide la rutina de nuevo una vez y después la muestra con un aviso "Split". Como la IA no puede sumar días, si el volumen no entra alarga la sesión y avisa, y como último recurso recorta accesorios (R35). El tiempo no se elige: R34 informa la duración estimada y R18 sirve de referencia (decisión 90). R1 (mínimo 2 días) y el máximo de 6 los valida el código.

### Duración de cada sesión
La IA decide cuánto dura cada sesión, con una **referencia según el perfil** (una guía, no un tope): principiante y "mantenerme activo" cerca de **60 minutos**; intermedio con masa o fuerza **60 a 90**; "perder grasa" **60 minutos de fuerza más el cardio**.

### Días: "Día 1, Día 2"
Los días se nombran por orden y no por día de la semana (no hay "lunes" ni "martes"): el Día 1 puede ser cualquier día de la semana. Cada día tiene un título con su foco ("Día 1 · Pecho y tríceps"). La app sugiere el siguiente: el primer día que todavía no se completó.

## Dónde está cada cosa

### La barra de abajo
Fija, siempre, también en la computadora. **Mini barra "entrenando ahora"** (decisión 92): mientras haya un día empezado y sin completar, una píldora oscura encima de la barra, en toda pantalla salvo el modo entrenar (decisión 124), con el día, el contador y el ejercicio activo; "Seguir" vuelve al modo entrenar. Si corre el reloj de descanso, la misma píldora muestra la cuenta atrás y al terminar vuelve el contador. Tiene **tres lugares**: **Inicio**, **Entrenar** (al centro, redondo y elevado) y **Perfil**. Rutinas y Progreso se abren desde Inicio, y mientras se está en ellos Inicio queda marcado.

### La Bienvenida (`/` sin sesión, decisión 167)
Es la portada pública. De arriba a abajo:

- **Portada:** "Cada semana, los kilos que te tocan", con "Crear cuenta", "Ver cómo funciona" e "Iniciar sesión" arriba a la derecha. Abajo, una barra que se carga con discos y un teléfono en el medio.
- **La semana en cuatro discos anchos:** la IA propone, entrenás (con series de muestra que se tocan y arrancan el descanso), cerrás la semana y los kilos suben.
- **"Y ves cómo avanzás":** mapa muscular, calendario, rutina manual y evolución de un ejercicio, con datos de ejemplo.
- **Cierre:** "Crear cuenta", la demo de YouTube, "Instalar la app en tu teléfono" (solo en el teléfono y sin instalar) y el aviso legal.

Con la app ya instalada queda solo la parte de arriba, con "Crear cuenta" e "Iniciar sesión".

### Inicio (`/`)
- **Franja oscura** (decisiones 78 y 79: todas las pantallas la llevan, menos el modo entrenar; Entrenar y el día llevan aro amarillo) con el logo, "Hola, nombre" y dos aros asomando (el rojo grande y uno azul; decisión 77). Sin fecha: no aportaba, porque los días del plan son "Día 1, Día 2" (a pedido del usuario, 2026-10-16).
- **"Hoy te toca":** la tarjeta principal. Con semana activa muestra la rutina, el número de semana, los discos de los días (el que toca hoy con aro azul), "N de M días", el próximo día con su duración y **Empezar día N**. Con todos los días completados muestra el confeti, "Semana completada" y **Cerrar semana** (decisión 128). Sin semana activa muestra las opciones de Generar. Después de cerrar un día, la tarjeta muestra directo el próximo con **Empezar** (se puede hacer más de un día en la misma fecha; el festejo del día se ve solo en el modo entrenar, ajuste de la decisión 154); con un día empezado, "Seguir entrenando" (decisión 124).
- **Aviso** de propuesta de la IA pendiente.
- **Tus rutinas:** "Tus rutinas" y "Nueva rutina" (abre el asistente o avisa).
- **Tu progreso:** cuatro tarjetas: **Resúmenes** y **Calendario** (abren directo), **Estadísticas** (el índice de Progreso, decisión 95) y **Cargar peso** (abre el recuadro sin salir de Inicio). Las tarjetas de acceso llevan el ícono y un texto corto en una sola línea.
- **Sin semana en curso** (decisión 66): la tarjeta de la semana completada lleva un festejo con confeti animado, "Semana N completada" y "Generar la semana siguiente". Con una semana en curso, el nombre del día va bajo "Día N" (también en Entrenar).

### Entrenar (`/entrenar`)
La semana en curso: "Te toca Día N" con su botón, la lista de días con su estado y, al final, **Cerrar semana**. Sin semana activa ofrece generar o empezar una rutina nueva.

### Rutinas (`/rutinas`)
Una franja oscura con el título y, debajo, la lista de rutinas de la más nueva a la más vieja (decisión 77). Cada tarjeta: el ícono del objetivo con un **aro** (rojo = con semana en curso, gris = sin ella), el nombre, el nivel con la etiqueta **"Activa"** (la rutina más reciente, con borde oscuro) o **"Terminada"** (decisión 102) y una flecha. Solo la activa se puede continuar o reabrir (el servidor responde 409 con las demás); las terminadas se miran. Ya no hay botón "+": **Nueva rutina** está en Inicio y en Entrenar. De cada rutina se baja a sus semanas (tarjetas con el estado, las fechas y los discos de los días), a sus días y a los ejercicios. **Eliminar una rutina** (decisión 149): el ⓘ de cada tarjeta abre el panel "Información" y, si la rutina **no tiene nada registrado** (ninguna serie hecha, ejercicio marcado ni día empezado o completado) ni una propuesta sin resolver, abajo aparece "Eliminar rutina", con un recuadro que confirma. Borra la rutina con sus semanas; con registros el botón no aparece y el servidor responde 409. **Eliminar una semana** (decisión 150): en la pantalla de la semana, abajo, "Eliminar semana" aparece solo si es la **última** de la rutina, **no es la única** y no tiene nada registrado (ni una propuesta de la rutina sin resolver); sirve también para una semana en curso. Al borrarla, la anterior vuelve a ser la última y se puede continuar desde ella. **"Reabrir semana"** (decisiones 66 y 151) aparece solo en una semana cerrada que se puede reabrir: la última de la rutina más reciente, sin otra semana en curso ni propuesta sin revisar.

**Desde Rutinas el día es solo para mirar** (decisión 53): no se registra, ni se cierra ni se reabre; se registra desde Entrenar o Inicio.

### Progreso (`/progreso`)
Un índice con **cuatro botones grandes** (Radar de músculos, Mapa muscular, Evolución por ejercicio y Cuerpo y peso). **Resúmenes** y **Calendario** se abren desde Inicio.

| Pestaña | Qué muestra |
|---|---|
| **Resúmenes** | `/progreso/resumenes`. Una fila con el botón **Día ▾ · Semana · Mes · Año** (decisiones 94 y 103; se recuerda), las flechas y la fecha (`dd/mm/aaaa` en Día). Los cuatro períodos son **por fecha** y suman todas las rutinas; la semana es de calendario (lunes a domingo). Muestran las tarjetas de números (días entrenados, series, kg, cardio, min entrenando), que **se tocan** para ver su gráfico de barras (por día en Semana y Mes, por mes en Año). **Día**: "Cómo te fue" (un disco por estado: superaste, cumpliste, **mixto**, no llegaste, sin registrar; el detalle ejercicio por ejercicio plegado, con una barra de búsqueda, donde cada ejercicio dice "Hiciste … / Tocaba …" cuando difiere). Lo que se marca "de más o de menos" es aparte de la señal que recibe la IA (decisión 104) |
| **Series por músculo** | `/progreso/musculos`: el **radar** (decisión 92) con el selector Día · Semana · Mes · Año: las series hechas en los 6 grupos grandes, contra el mínimo de 10 por semana (R3, escalado al período) y el período anterior; la cantidad de cada músculo sale en un globo al pasar el mouse o tocar |
| **Mapa muscular** | `/progreso/mapa`: las mismas series, pintadas sobre el cuerpo (frente y espalda) en 4 tonos de azul; incluye bíceps, tríceps, gemelos y core. El dibujo sale del sexo del perfil; con "otro" se elige (decisión 95) |
| **Evolución por ejercicio** | `/progreso/ejercicios`: la evolución de un ejercicio por fecha, **acumulando todas las rutinas** (decisión 69), como una **curva continua** con fechas reales, un círculo en cada semana con dato (decisión 156) y el botón de rango Semana · Mes · Año; el buscador lista los ejercicios del que más hacés al que menos, con las semanas (decisión 157) |
| **Cuerpo** | Dos pestañas: **Resumen** (peso, IMC, grasa y una curva continua de la evolución con el botón de rango Mes · Año · Todo, la medida Peso · Grasa · IMC y el estilo del gráfico de Evolución por ejercicio) y **Lista** (las mediciones, para corregir o borrar); "Cargar peso" en las dos |
| **Calendario** | Un mes en cuadrícula con un disco en cada día entrenado, hoy con aro azul; histórico, desde el primer entrenamiento. Tocar un día muestra qué se hizo |

## Entrenar un día

### El modo entrenar
"Empezar día N" abre una pantalla con **un ejercicio a la vez** y la serie actual en grande (decisión 46):

- **Entrada en calor:** si el día tiene movilidad, es el primer paso (decisión 56). No tiene series ni cuenta como ejercicio hecho.
- **Cronómetro de la entrada en calor y del cardio** (decisión 122): el tiempo planificado en grande con **▶ Empezar** y **Saltar**; el cronómetro sube desde 0:00 (sigue si se sale de la pantalla y se frena con el día detenido) y **✓ Finalizar** guarda los minutos reales y pasa al siguiente. En el cardio los minutos van como lo realizado (en azul con "tocaba X min" si difieren). Saltar no la marca como hecha. Desde la decisión 135 el cronómetro va dentro de un anillo que se llena hacia lo planificado y queda verde al pasarlo ("+N min"); gris con el día detenido. Desde el 2026-11-13 el anillo se ve como el del reloj de descanso (disco blanco, aro en tinta, sin tarjeta atrás, con "Entrada en calor" o "Cardio" arriba del tiempo), y "Hecha" es una fila con disco verde, los minutos y lo planificado (sin reabrir ni deshacer: no existen para la entrada en calor).
- **Fin del día** (decisión 154, reemplaza a la 136): al terminar el último paso aparece sola una pantalla con el confeti, "Día N completado", el nombre del día, los discos de la semana y tres números en tarjetas con franja de color: duración (con la entrada en calor), series y kilos movidos (o minutos de cardio si no hubo kilos). Si quedaron ejercicios sin hacer, lo dice. Un solo botón, **Cerrar**, cierra el día y va a Inicio; antes de tocarlo se puede volver con ‹ a corregir.
- **Serie hecha:** guarda lo planificado o lo cambiado en la tabla **"Series · kilos y reps"**, que se despliega debajo de los discos (plegada en cada ejercicio): una fila por serie con casillas que se escriben o se mueven con ▲ ▼. En una serie ya hecha, el cambio se guarda al instante (decisión 120; sin lápiz). Desde la segunda semana, la columna "Antes" muestra lo hecho en esa serie la semana anterior (decisión 161).
- **Detener, retomar y reiniciar** (decisión 121): íconos junto al reloj de la sesión. Detenido, el reloj se frena (no cuenta en la duración), no se registra y la píldora "entrenando ahora" queda gris con "Retomar". Reiniciar, con confirmación, deja el día sin empezar (borra lo registrado y apaga el reloj) y vuelve a Entrenar.
- **Reloj de descanso** (decisión 155): arranca solo con "Serie hecha", con el descanso del ejercicio (también tras la última serie, antes del ejercicio siguiente; no antes de un cardio), y un botón chico ⏱ lo arranca a mano. Una etiqueta "⏱ 1:30" junto al ⓘ muestra el descanso antes de empezar. Corriendo, un disco de pesa (tinta con agujero, lo que queda en rojo) ocupa el lugar de la serie, con −10 s, +10 s, "Sigue:" y "Saltar descanso". Al llegar a cero vibra y el disco se pone verde con "¡Listo!" y un botón con lo que sigue; y si se sale a otra pantalla lo muestra la mini barra "entrenando ahora" (decisiones 48 y 92); si no hay un día en curso, una franja arriba de la barra.
- Al terminar las series del ejercicio, lo marca y sigue con el próximo sin hacer; si se sale, retoma donde quedó. Flechas ‹ › para pasar de ejercicio.
- El último día de la semana también termina en esa pantalla; "Cerrar semana" queda en Inicio ("Semana completada") hasta que se decida otra cosa (la parte de la decisión 133 queda sin efecto).

### La lista del día
Además del modo entrenar, el día (`/semanas/{id}/dia/{n}`) se puede ver como lista: cada ejercicio es una tarjeta con el nombre grande, los números debajo y los discos del que está en curso; tocarla la despliega (una por vez) con las series, "Cómo hacerlo" y "Por qué está en tu rutina" (decisión 47). Hay barritas y flechas para pasar al día anterior o siguiente.

### Planificado vs. real
Cada día indica qué toca por ejercicio ("Toca press banca **3 × 8 con 50 kg**"). Se registra así:

| Lo que hace | Qué queda guardado |
|---|---|
| Marca el ejercicio sin cambiar nada | Cada serie con sus repeticiones y su peso planificados |
| Carga lo que realmente hizo (3 × 10 con 40 kg) | Lo que escribió, y el ejercicio queda hecho |
| No toca nada | El ejercicio queda como no hecho |

De la diferencia entre lo planificado y lo real salen el análisis y la semana siguiente.

### Series
- **Fila compacta:** si todas las series son iguales muestra "4 × 10 · 50 kg"; si difieren, un rango. Ese resumen se calcula, no se guarda.
- **Marcar una serie como hecha** (opcional) guarda lo planificado; **Desmarcar** borra lo registrado. **Editar** una serie (Guardar y Cancelar) registra lo realizado y deja la serie como hecha; el plan queda visible como referencia ("tocaba 8 × 55 kg").
- **Marcar un ejercicio como hecho** lo **cierra y lo bloquea**: las series sin registrar copian lo planificado y las editadas se respetan. **Reabrir ejercicio** lo desbloquea sin borrar nada; **Deshacer** borra lo registrado (con confirmación).
- **El plan no se edita a mano** (decisión del 2026-10-09). Lo único que la persona edita es lo realizado. La única excepción es **Cambiar ejercicio** en la propuesta pendiente (decisión 65).

### Descanso y movilidad
- **Descanso:** cada ejercicio trae el descanso entre series que propone la IA (`rest_seconds`).
- **Movilidad y equilibrio:** cada día puede traer un texto ("5 a 10 min de movilidad de cadera"); es una indicación, sin series.

### Cardio e isométricos
- **Cardio:** un ejercicio más, medido en **minutos** ("cinta · 30 min"). Sin cambios se toma como hecho tal cual.
- **Isométricos** (plancha): un ejercicio más, medido en **segundos** por serie. Cuenta como fuerza para los días y el volumen.

### Día completado
- Cierra la sesión (`workout_sessions.finished_at`). Los ejercicios sin registrar quedan como no hechos y se puede completar con pendientes.
- Con el día completado no se puede editar nada. **Reabrir día** (en la lista del día, con confirmación) lo deja sin hacer, como si nunca se hubiera empezado: borra lo registrado y el reloj vuelve a cero (decisión 123).
- Los datos se guardan a medida que se cargan, no al terminar: si se corta la app no se pierde nada.
- Un día está **completo** cuando se tocó "Día completado" y **a medias** si solo hay algo registrado.

## La IA propone, la persona decide

Toda propuesta se guarda primero y se escribe en el plan **solo al aceptarla**, con vista previa.

### Cerrar la semana
El cierre es siempre **manual**, con un botón. Nunca se genera la semana siguiente por fecha.

1. Se toca **Cerrar semana** (al final de Entrenar). Puede hacerse aunque falten días: la app avisa cuáles faltan y esos días **cuentan como no hechos**. En el mismo recuadro hay un **comentario opcional** ("¿Cómo te sentiste esta semana?", hasta 1.000 caracteres): queda fijo y la IA lo lee.
2. Con **Generar la semana siguiente**, la IA recibe la última semana cerrada: por ejercicio, lo planificado y lo realizado serie por serie, y una **señal** que calcula el código (superó, cumplió, no llegó o sin registrar). La IA solo lee si el comentario cuenta **cansancio**, **dolor** o ninguno, y **el código pone el peso** de los ejercicios que ya estaban (decisión 163; R9, R10, R28 y R36): si superó, lo levantado más un salto del equipo; si subió la carga sin llegar a las repeticiones, lo levantado; si cumplió o no llegó, el planificado. Con cansancio no sube nada y lo que no llegó baja un escalón. Con dolor tampoco sube, y la IA puede bajar o cambiar el ejercicio. Los ejercicios nuevos llevan el peso de la IA. Mantiene los mismos ejercicios y escribe un **resumen** que se ve arriba de la vista previa. El resumen no nombra pesos: los cambios están en la pestaña "Cambios".
3. La propuesta muestra **antes y después** (tarea #49): una etiqueta en cada ejercicio (↑ o ↓ antes X kg, antes 3 × 10, nuevo o sin cambios) y la pestaña "Cambios". Se acepta o se descarta.

Una llamada a la IA por cierre: el gasto es predecible.

### Reabrir una semana (decisión 66)
Desde la semana cerrada, con confirmación. Solo la última de su rutina, y no si hay otra semana en curso ni una propuesta sin revisar. Se borra el comentario de cierre; no se pierde lo registrado. Después de cerrar, **Entrenar** ofrece **Generar la semana siguiente** o **Empezar una rutina nueva**; **Inicio** ofrece solo **Generar la semana siguiente** (para una rutina nueva está la tarjeta "Nueva rutina" de más abajo).

### Descartado por ahora
- **Pausar la rutina activa o dejar otra en espera** (2026-10-15): innecesario. Se cierra la semana y se empieza otra; la anterior queda "lista para continuar".
- **Ajuste conversando durante la semana** (decisión 45, #29): el plan no cambia durante la semana y lo que no anda se cuenta al cerrarla.
- **Avisos al usuario** (decisión 63) y **ajuste de ejercicios repetidos** (decisión 64).
- **"Cómo me sentí" por día** (#46), **semáforo de dolor** (#51) y **esfuerzo por serie** (#48) no se piden (decisiones 71, 74 y 85). Cómo se sintió la persona y el dolor se cuentan en el **comentario al cerrar la semana**, que la IA lee. El esfuerzo se deduce de comparar peso y repeticiones (decisión 73); los controles viejos de carga y dolor se conservan en el backend, pero no se piden ni se mandan en generaciones nuevas. La semana liviana (R30) está descartada (decisión 72).

## Puntos abiertos

- **Comparar contra la semana pasada** en Progreso: hoy el resumen compara contra lo planificado (decisión del 2026-10-15); contra la semana anterior queda como mejora posible.
- **Recuperar y restablecer la contraseña.**
- **Encabezado de Inicio:** la fecha se sacó; queda por decidir si el logo se queda en la franja o se achica (el logo ya es el definitivo, decisión 76).

## Efectos sobre el modelo de datos

El detalle está en `docs/modelo-datos.md`. Cómo se refleja este flujo:

- `profiles`: `birth_date` (la edad se calcula; `age` se conserva para perfiles viejos), peso, altura, sexo y limitaciones. Sin nivel, objetivo ni equipamiento. **Migración 0018.**
- `routines`: nombre, objetivo, nivel, `days_per_week`, `split_type` y `session_minutes` (dato histórico apagado, decisión 90); agrupan las semanas.
- `week_plans`: pertenece a una rutina; `week_start` es cuándo se activó, `closed_at` cuándo se cerró, y guarda el comentario de cierre y el resumen de la IA.
- `plan_days`: `day_index` es el orden (Día 1, Día 2...), no un día del calendario.
- `plan_exercises` y `plan_sets`: lo planificado (una fila por serie, con repeticiones o duración y peso).
- `set_entries`: lo real, enlazado a la serie planificada (`plan_set_id`). Una serie "hecha" tiene una fila acá.
- `workout_sessions`: una por día; `finished_at` es "Día completado" y es lo que usa el **calendario**.
- `exercise_completions`: los ejercicios cerrados con "Marcar como hecho".
- `plan_proposals`, `ai_calls` y `catalog_embeddings`: propuestas de la IA (`pending`, `accepted` o `discarded`), registro de cada llamada para los topes de Gemini y vectores del catálogo (pgvector).
- Endpoints de lectura para Progreso: `GET /weeks/{id}/summary`, `GET /exercises/{id}/history` y `GET /calendar?month=&tz=`.
