# Backlog inicial de Spotter

Para copiar a GitHub Projects: un milestone por semana (S1 a S6) y un issue por cada línea.
Etiquetas sugeridas: `backend`, `frontend`, `ia`, `docker`, `docs`, `complementaria`.
Columnas del tablero: Todo, In Progress y Done (la columna "Esta semana" se quitó el 2026-10-16). Cada issue tiene su definición completa (para qué sirve, cómo se accede, qué ve el usuario, acciones, datos y criterios de aceptación); acá va la lista y un resumen.

## S1: Planificación y setup
- [x] Definir idea y alcance del proyecto `docs`
- [x] Crear repo en GitHub con estructura base `docs`
- [x] Crear tablero de GitHub Projects con este backlog `docs`
- [x] Escribir el README (idea, stack, estructura) `docs`
- [x] Docker Compose de desarrollo (backend, frontend, PostgreSQL) `docker`
- [x] Docker Compose de producción `docker`
- [x] Esqueleto de FastAPI con endpoint de salud `backend`
- [x] Esqueleto de Next.js con TypeScript `frontend`
- [x] Configurar Alembic y primer modelo de datos `backend`
- [x] Diseñar el modelo de datos `backend` `docs`
- [x] Publicación LinkedIn 1: el problema y la idea `docs`

## S2: Core de funcionalidades
- [x] Tabla de ejercicios que se completa al guardar el plan `backend` (#12)
- [x] ~~Editar la semana a mano~~: **no se hace** (decisión del usuario, 2026-10-09). El plan y la propuesta no se editan; solo se edita lo realizado, y el plan lo cambia la IA (#29). Cerrada como "no se hace" `backend` `frontend` (#13)
- [x] Registro de sesiones (API): lo realizado por serie, series y ejercicios hechos, ejercicio cerrado y reabrir, Día completado y reabrir `backend` (#14). El esfuerzo pasó a su propia tarea (#48)
- [x] Vista de planes semanales: Mis rutinas, Semana y Día `frontend` (#15)
- [x] Formulario de registro de sesión: la vista del día con Editar, Marcar como hecha y Día completado `frontend` (#16)
- [x] ~~Estado global en el frontend~~: **no se hace por ahora**. Cada pantalla pide sus datos y ninguna necesita compartir estado; se reabre si aparece un caso concreto `frontend` (#17)
- [x] Perfil del usuario (edad, peso, altura, nivel, equipamiento, limitaciones y objetivo) `backend` `frontend` (#18)
- [x] Publicación LinkedIn 2: primer avance con capturas, publicada el 2026-10-12 `docs` (#19)

## S3: Autenticación
- [x] Registro de usuario `backend` (#20)
- [x] Login con JWT: cookie httpOnly de 7 días, `/auth/login`, `/auth/logout` y `/auth/me` `backend` (#21)
- [x] Proteger rutas del backend: `get_current_user` lee la cookie y da 401 `backend` (#22)
- [x] Pantallas de registro e inicio de sesión `frontend` (#23)
- [x] Rutas protegidas en el frontend: `proxy.ts`, `apiFetch` y Cerrar sesión `frontend` (#24)
- [x] Tests básicos con pytest (auth y rutinas): 23 de autenticación y 8 del script de reclamo `backend` (#25)

## S4: IA, complementos y mejoras
- [x] Prompt y respuesta en JSON validada con Pydantic, para la primera rutina `ia` `backend` (#26). El prompt de la semana siguiente va en #27
- [x] Cerrar semana: botón con aviso de los días sin completar, sin IA `backend` `frontend` (#47)
- [x] Generar semana nueva: al continuar una rutina, la IA lee lo planificado frente a lo real de la última semana cerrada y propone la siguiente, con un resumen (antes "Cierre semanal"). Probada con Gemini real `ia` (#27)
- [x] Progreso: resumen de cada semana (días, series, kilos movidos, minutos de cardio, cómo te fue en cada ejercicio, lo que dijo la IA y el comentario), con `GET /weeks/{id}/summary` `frontend` `backend` (#28)
- [x] Progreso: gráfico de un ejercicio a lo largo de las semanas (mayor peso por semana y récord, en SVG). Depende de #28 `frontend` `backend` (#62)
- [x] ~~Ajuste conversando (regenera la semana y la guarda)~~: **no se hace por ahora** (decisión 45, 2026-10-12). Durante la semana el plan no cambia; lo que no anda se cuenta al cerrarla. Cerrada como "no se hace por ahora" `ia` (#29)
- [x] Topes de uso de Gemini (diario y por minuto) `ia` `backend` (#30)
- [x] Propuestas de la IA: ver la pendiente desde la portada (`GET /proposals/pending`) y vista previa con aceptar o descartar para "Generar rutina" `ia` `backend` `frontend` (#45). El antes y después pasó a #49
- [x] Antes y después en las propuestas de semana nueva: qué cambia, con el valor anterior y el nuevo. Depende de #27 (hecha); el ajuste (#29) se descartó por ahora `ia` `backend` `frontend` (#49)
- [x] ~~Nota de cómo me sentí al terminar la sesión (botones y texto)~~ **No se hace** (decisiones 71, 74 y 85): cómo se sintió el entrenamiento y el dolor se cuentan en el **comentario al cerrar la semana** (#50). Los datos viejos de #63 quedan guardados, pero ya no se piden ni se envían en nuevas generaciones `backend` `frontend` (#46)
- [x] Comentario escrito del usuario al cerrar la semana (cómo se sintió), que la IA lee al armar la semana siguiente `backend` `ia` `frontend` (#50)
- [x] ~~Esfuerzo por serie (1 a 10) al editar lo realizado~~ **No se hace** (decisión 74): el esfuerzo se deduce comparando peso y repeticiones; el dolor va en el comentario al cerrar la semana `backend` `frontend` (#48)
- [x] Catálogo de ejercicios para la IA (RAG): la IA arma la semana solo con los **167 ejercicios** de `backend/app/ai/exercises.json` (117 aprobados el 2026-10-14 y 7 de aductores, antebrazo y tibial del 2026-10-26, que esperan su aprobación). Embeddings de Gemini en PostgreSQL con pgvector, recuperación por nivel y similitud, y el código rechaza lo que no esté en el catálogo. Decisión 58. El profesor dio el OK (2026-10-26): solo preguntó qué se usaba; hay que saber decir que se usan los embeddings de Google `backend` `ia` (#52)
- [x] ~~Semáforo de dolor (R31): zona y gravedad de 0 a 10 en la nota del día~~ **No se hace** (decisiones 71, 74 y 85): el dolor se informa en el comentario al cerrar la semana. Las marcas viejas de #63 se conservan en la base, pero R31 ya no recibe esos valores `backend` `frontend` `ia` (#51)
- ~~Elegir camino A o B al empezar (#43) y formulario de rutina actual, camino B (#44)~~ **No se hicieron así**: el camino B se descartó (decisión 40) y volvió el 2026-12-23 como "Armarla yo" (decisión 160, #72, hecha); el nivel y el objetivo se eligen al generar
- [x] Refactor y mejoras de UX: shadcn/ui y Tailwind en versión básica (sin estilos propios todavía), con componentes compartidos para el error y el recuadro de confirmación. Decisión 38; probado en una copia temporal `frontend` (#31)
- [x] Diseño "Disco" (tema): colores de los discos, fuentes Barlow y Barlow Condensed, variables de shadcn en `globals.css` y modo oscuro. Decisión 41 `frontend` (#53)
- [x] Navegación y pantalla Entrenar: barra fija abajo (Entrenar, Rutinas y Perfil), portada "Entrenar" con el próximo día y el progreso en discos, "Cerrar semana" al final de Entrenar y "Cerrar sesión" en el Perfil. Decisiones 42 y 44. Depende de #53 `frontend` (#54)
- [x] Rediseño del día, las rutinas y la propuesta: series como discos que se tocan para marcarlas, acciones chicas con íconos (lápiz, tilde, cruz, candado y tacho con confirmación) y el resumen de la IA en la propuesta. Decisiones 43 y 44. Depende de #53 `frontend` (#55)
- [x] El día con progreso, "Semana pasada" y discos a la vista: barra de progreso arriba, lo real de la última semana cerrada de la rutina en cada ejercicio (con la diferencia de peso) y discos que se marcan sin abrir. Cambio chico en `GET /weeks/{id}/days/{n}` `frontend` `backend` (#56)
- [x] Modo entrenar, un ejercicio a la vez: "Empezar día N" abre una pantalla con la serie actual en grande, "Serie hecha" y el ejercicio siguiente. "Serie hecha" guarda lo planificado (se corrige con el lápiz) y no hay reloj de descanso (decisión 46). Depende de #56 `frontend` (#57)
- [x] Día compacto, entrar al ejercicio y Entrenar al centro de la barra: la lista del día solo con nombre grande, números y discos del ejercicio en curso; tocar la tarjeta entra al ejercicio con el detalle (semana pasada, cómo hacerlo, por qué, lápiz en la esquina, reabrir y deshacer). Decisión 47 `frontend` (#58)
- [x] Reloj de descanso circular: botón redondo junto a "Serie hecha", el círculo ocupa el lugar de la serie, −15 s, +15 s y Saltar; vibra al terminar y una franja lo muestra en otras pantallas. Decisión 48. Depende de #58 `frontend` (#59)
- [x] Inicio, la página principal con sesión iniciada: saludo, "Hoy te toca", avisos y accesos rápidos; Entrenar pasa a `/entrenar` y la barra tiene cinco lugares (Progreso reservado para #28). Decisión 51 `frontend` (#60)
- [x] Revisar cómo se decide la cantidad de días por semana: **opción A**, el usuario la elige al generar (principiante 2 o 3, el resto de 2 a 6), se guarda en la rutina y se puede cambiar al continuar. Decisión 52 `ia` `backend` `frontend` (#61)
- [x] Marca opcional de carga y dolor por ejercicio, en el modo entrenar (decisión 74), implementada el 2026-10-16 y **oculta desde la decisión 85**; las columnas existentes y los datos previos se conservan `backend` `frontend` `ia` (#63)
  - **Estado actual:** la UI y el envío de esas marcas se apagaron por decisión 85. Las columnas se mantienen por compatibilidad con registros previos; las generaciones nuevas usan el comentario de cierre y `signal()`.
- [x] Publicación LinkedIn 3: cómo la IA arma tu semana, publicada el 2026-10-16 como "Segundo avance de Spotter" `docs` (#32)
- [x] Radar de series por músculo en Estadísticas y mini barra de entrenamiento en curso unida al reloj de descanso (decisión 92, 2026-10-26) `backend` `frontend` (#70)
  - **Pendiente de las referencias, sin decidir:** mapa del cuerpo, informe mensual y cabecera del día con ejercicios y músculos.
- [x] Pantalla de cierre del día con duración, series y volumen y botones a estadísticas e Inicio (decisión 93, 2026-10-26) `frontend` (#71)
- [x] R36 con el peso sugerido calculado por el código y la estructura del día como aviso en vez de rechazo (decisión 101, 2026-10-26) `ia` `backend`
  - **Pendiente:** el volumen y la duración de las semanas nuevas salieron bajos en las pruebas (29 a 37 min, avisos R3); ver si es el prompt o variación de Gemini.
- [x] Publicación extra de LinkedIn: "Tercer avance de Spotter" (estructura y días elegibles, reparto parejo de series, seguimiento del peso, interfaz renovada y cuenta más segura), publicada el 2026-10-25 `docs`

> **Para la Semana 4 (idea, sin definir):** pasar la lectura de datos a Server Components de Next (cookie del usuario reenviada al backend, invalidación por etiquetas tras cada acción) y que los componentes reciban los datos como propiedades. Reemplaza la tarea #17, cerrada como "no se hace por ahora".

## En construcción (se está definiendo, sin código todavía)

- [x] ~~**Restricciones motrices en el perfil**~~ — **fuera del alcance** (decisión 105, 2026-10-29): no se hace. El borrador queda como referencia en [docs/restricciones-motrices-borrador.md](restricciones-motrices-borrador.md).
  - **Fase 1:** solo "No puedo usar las piernas", sobre las etiquetas que ya tiene el catálogo.
  - **Falta decidir:** el alcance de la fase 1, qué pasa con el cardio sin piernas, si va como paso del asistente o como tarjeta del Perfil, fuentes para brazo y mano, el texto de los casilleros y quién revisa las reglas y el catálogo.

## S5: Calidad y despliegue
- [x] Explicación por ejercicio ("¿por qué esto?"): cubierta con el campo `reason` que trae cada ejercicio y se muestra plegado en el modo entrenar; sin botón que llame a la IA `ia` `complementaria` (#42)
- [x] Sustitución de ejercicios en la propuesta: botón "Cambiar ejercicio" con las alternativas del catálogo, en todos los días donde aparece y sin IA (decisión 65, 2026-10-15) `backend` `frontend`. Cambiar un ejercicio ya aceptado en la semana activa **no se hace** (2026-10-26: sería anular el plan, no generarlo).
- [x] Animación de carga mientras se genera la rutina: pantalla completa con el disco que gira y frases (decisiones 67 y 85) `frontend`
- [x] Cambiar la contraseña desde la pestaña Cuenta: pide la actual y cierra las sesiones de los demás aparatos (decisión 80, 2026-10-16) `backend` `frontend` (#64)
- [x] Aviso legal visible en la app `frontend` (#34). **Hecho el 2026-11-12 (decisión 138), versión 1.1 el 2026-11-13 (decisión 139, nombra a Cloudflare):** página pública `/aviso-legal`, enlace al pie de Bienvenida, Login y Registro, dos casillas en el último paso del perfil (el aviso y el consentimiento de datos de salud) y pantalla para aceptar la versión vigente. **Falta:** la revisión de un abogado. El borrador original queda en [docs/aviso-legal-borrador.md](aviso-legal-borrador.md)
- [ ] Más tests y revisión de errores `backend`
- [ ] **Cerrar sesión lleva a la Bienvenida, no al Login** `frontend` (pedido del usuario, 2026-11-07; **para hacer después**)
  - **Para qué sirve:** hoy "Cerrar sesión" (pestaña Cuenta del Perfil, `perfil/page.tsx`, `cerrarSesion()`) manda a `/login`. El usuario quiere que vuelva a la **Bienvenida** (la portada sin sesión, con "Iniciar sesión" y "Crear cuenta").
  - **Cómo se accede:** Perfil, pestaña Cuenta, botón "Cerrar sesión". No hay pantalla nueva.
  - **Qué hace:** llama a `POST /auth/logout` (borra la cookie) y después va a la Bienvenida, que es la dirección `/` cuando no hay sesión.
  - **Ojo al hacerla:** usar una carga completa de la página (`window.location.replace("/")`) y no `router.push`: Next guarda en el navegador la versión de `/` que vio con sesión (Inicio) y la mostraría igual (ver la misma trampa en el login, 2026-11-07). El 401 automático de `apiFetch` (`lib/api.ts`) hoy también lleva a `/login`; decidir si ese caso queda así (sesión vencida, tiene sentido) o también va a la Bienvenida.
  - **Criterios de aceptación:** (1) al cerrar sesión se ve la Bienvenida y no el Login; (2) el botón "atrás" no vuelve a una pantalla con sesión; (3) tocar "Iniciar sesión" desde ahí lleva al login normal; (4) comprobado en la web desplegada, no solo en desarrollo.
- [x] **Entrada en calor con cronómetro y "Finalizar"** `frontend` `backend` (pedido del usuario, 2026-11-07; **hecha el 2026-11-09, decisión 122**, que responde las seis preguntas de abajo y suma el cardio)
  - **Para qué sirve:** hoy la entrada en calor (modo entrenar, primer paso del día si hay `mobility_notes`) muestra el texto y el tiempo en grande, con un solo botón **"Listo, empezar"** que salta al primer ejercicio. No se guarda y no cuenta como hecha: se da por hecha en cuanto hay algo registrado en el día (decisión 56). El usuario quiere que haya un tiempo real y una confirmación.
  - **Cómo se accede:** Entrenar, "Empezar día N", y la primera pantalla del modo entrenar (`EntrenarView.tsx`, componente `EntradaEnCalor`). También la tarjeta de la lista del día.
  - **Qué ve y qué hace el usuario:** (1) toca el botón y arranca un **cronómetro** (minutos y segundos corriendo); (2) hace la entrada en calor; (3) toca **"Finalizar"** y recién ahí **cuenta como hecha**, y la app pasa al primer ejercicio sin hacer.
  - **Datos:** hoy no hay dónde guardarla. Hace falta guardar al menos que se hizo (y, si se quiere, cuánto duró).
  - **ANTES DE CONSTRUIRLA, preguntarle al usuario estas seis decisiones (no resolverlas por cuenta propia; "el usuario está al mando"). Falta decidir:** (a) si el botón que arranca se sigue llamando "Listo, empezar" u otro texto; (b) qué pasa si sale de la pantalla con el cronómetro andando (¿sigue corriendo como el reloj de descanso, que se guarda con la hora de fin?); (c) si se guarda la duración o solo "hecha"; (d) si aparece en las estadísticas (Resumen del día, duración medida) y suma a la duración de la sesión; (e) qué pasa con los días viejos, que no tienen el dato; (f) si se puede saltear sin cronómetro ("Saltar") o es obligatorio.
  - **Criterios de aceptación (a ajustar cuando se decida lo anterior):** (1) al tocar el botón arranca un cronómetro visible; (2) "Finalizar" lo detiene y marca la entrada en calor como hecha; (3) recargar la página no pierde lo marcado; (4) un día sin movilidad no muestra nada de esto; (5) la lista del día muestra la tarjeta como hecha; (6) comprobado en un celular.
- [ ] **Instalar la app en el teléfono (PWA)** `frontend` (pedido del usuario, 2026-11-07). **Construida el 2026-11-07 (decisión 116). Probada por el usuario ese día en un Android real:** se instaló desde el botón de la Bienvenida y se pudo iniciar sesión adentro de la app (criterios 1, 4 y 5). **Falta:** el iPhone (criterio 3) y comprobar que la sesión sigue al cerrar y volver a abrir la app. Las preguntas de "Falta decidir" quedaron respondidas en la decisión 116. Parte de la idea "PWA (instalable) y despliegue" de "Ideas" (más abajo); ahora que la web está en HTTPS (Vercel) ya se puede definir.
  - **Para qué sirve:** que la persona tenga Spotter como un ícono en la pantalla de inicio del teléfono y la abra a pantalla completa, sin la barra del navegador, como una app más. Sin tiendas.
  - **Cómo se accede:** abriendo la web en el teléfono y eligiendo "Instalar app" o "Añadir a pantalla de inicio" en el menú del navegador (en iPhone, desde Safari con "Compartir"). Hoy ese menú ya permite crear un acceso directo, pero abre la web con la barra del navegador y sin ícono propio.
  - **Qué hay que hacer:** un `app/manifest.ts` (nombre, nombre corto, colores, `display: "standalone"`, dirección de inicio) y los íconos en los tamaños que pida la plataforma. Hoy solo existe el `icon.svg` de la pestaña del navegador.
  - **Falta decidir (del usuario, preguntar antes de construir):** (a) el ícono (propuesta del backlog: el disco rojo sobre fondo tinta; decisión 76 dejó el ícono de la PWA abierto); (b) el nombre que se ve bajo el ícono ("Spotter"); (c) si se ofrece un botón o aviso dentro de la app para instalar o solo se explica en un texto; (d) si hace falta que funcione sin internet (hoy no: las pantallas piden datos al servidor); (e) las tiendas (Google Play, App Store) siguen fuera, con costos sin verificar.
  - **Verificado el 2026-11-07 (MDN y Apple):** Android con Chrome o Samsung Internet la instala como app real; con otros navegadores solo crea un acceso directo. iPhone: desde el menú Compartir, con Safari, Chrome, Edge y otros desde iOS 16.4. Mac: Safari 17 en adelante (macOS Sonoma 14), Archivo, Añadir al Dock; Chrome y Edge también instalan en escritorio. Chrome exige un manifest con `name` o `short_name`, `start_url`, `display` e íconos de **192 y 512 px**, más HTTPS (ya está en Vercel); el service worker no hace falta para instalar. [MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable), [Apple: Add to Dock](https://support.apple.com/en-us/104996).
  - **Sigue sin verificar:** cómo se instala en iPhone paso a paso en la página de Apple (la que consulté solo cubre Mac), y qué funciones extra, como notificaciones, quedan disponibles en iPhone.
  - **Criterios de aceptación:** (1) en Android (Chrome) aparece "Instalar app" y queda un ícono con el nombre y el diseño elegidos; (2) abierta desde el ícono, no muestra la barra del navegador; (3) en iPhone se puede añadir a la pantalla de inicio con el mismo ícono; (4) el login y la sesión funcionan igual desde la app instalada; (5) comprobado en un teléfono real, no solo en el emulador.
- [x] Deploy en producción: Vercel (frontend y backend) y Neon (PostgreSQL), abierta al público el 2026-11-07 (decisiones 113 y 115) `docker`
- [x] README completo (cómo levantar, capturas) `docs`. **Hecho:** portada con link, insignias y 4 capturas (2026-11-12, rehechas el 2026-11-13), la IA descrita como Cloudflare Workers AI, link al video de la demo, y autor y licencia MIT (2026-11-16)
- [x] Publicación LinkedIn 4: "Cuarto avance de Spotter" (la app en la web, instalable en el teléfono, modo entrenar renovado, mapa muscular por partes y la prueba con un amigo), publicada el 2026-11-10 `docs`

## S6: Demo Day y cierre
- [x] Video demo `docs`. **Hecho el 2026-11-15:** 3:21, vertical, grabado de la app real, subido a YouTube como oculto y enlazado en el README. **Falta decidir:** si pasa a público
- [ ] Publicación LinkedIn final con la demo `docs`
- [x] Plan a 30 días `docs` (armado el 2026-11-19; sus tareas están en el bloque 4 del plan de cierre)

## Plan de cierre (armado el 2026-11-16, para retomar)

> **#35 cerrada (2026-11-17):** workflow de GitHub Actions probado y en verde, y los primeros tests del frontend (decisión 147). Los tests de pantallas completas (iniciar sesión, Día completado, cerrar semana) y más funciones de `lib/format.ts` pasan al plan a 30 días (#41).

En orden. Lo que dice **Vos** es una decisión o una prueba del usuario; lo que dice **IA**, trabajo del asistente, que muestra antes de construir.

### Bloque 1: que "Generar rutina" no falle en la demo

Medido el 2026-11-16 con Cloudflare (3 llamadas reales): ese día escribió unos 35 tokens por segundo (el 12/11, unas tres veces más rápido) y la duración depende de cuánto escribe. Perder grasa de 3 días: 150 s. Masa de 4 días: 230 s (la app corta a los 200). Perder grasa de 6 días: Cloudflare la cortó (408) a los 236 s. La respuesta era 42 % series, 32 % etiquetas, 10 % "por qué" y 4 % "cómo hacerlo".

- [x] **La IA no escribe el tipo ni las etiquetas** (commit `057da6d`, 2026-11-16): los pone el catálogo (`from_ai` en `ai/catalog.py`, modelo `AiRoutine`). Masa de 4 días: de 230 s a 97 s. Subido el 2026-11-17. **Falta:** probar "Generar rutina" desde la pantalla, rutina nueva y continuar.
- [x] **El cardio inventado en masa** (hecho el 2026-11-17): el prompt de masa y fuerza dice que la rutina no lleva cardio (`cardio_text` en `ai/prompt.py`) y la línea de los tipos ya no nombra máquinas. Probado con Cloudflare en desarrollo: 3 de 3 rutinas de masa de 4 días (torso/pierna) en el primer intento, sin cardio ni "Catálogo" (49 a 147 s), las 3 con aviso R3. Antes: Las dos rutinas de masa medidas se rechazaron por un cardio que no está en la lista ("Cinta de correr", "Ciclismo estático"); en masa la lista no trae cardio. Para qué: que el primer intento no se rechace. Qué hacer: leer qué partes del prompt nombran cardio cuando el objetivo es masa o fuerza y mostrar el cambio de texto. Criterio: 3 generaciones de masa seguidas sin rechazo por "Catálogo".
- [x] **Nombre parecido: decidido el 2026-11-17, solo singular y plural** (**Vos**). `find` (`ai/catalog.py`) busca primero el nombre exacto y, si no está, sin la "s" o "es" final de cada palabra (`sin_plural`; ningún par del catálogo choca, lo comprueba un test). "Curl femoral en máquina" (sentado o acostado) se sigue rechazando. La corrección por parecido (`difflib`, umbral 0,90, ganador con 0,05 de ventaja y solo dentro de la lista de esa generación) queda **sin hacer**, para cuando aparezcan errores que no sean de plural. Antes: En desarrollo, 4 de 8 intentos registrados se rechazaron (3 por "Catálogo"). Opción: si el nombre se parece mucho a uno de la lista, usar ese. Riesgo: que elija un ejercicio distinto del que quiso la IA.
- [x] **Decidir: series agrupadas** (**Vos**; hecho el 2026-11-17, decisión 145). Que la IA escriba "N series de X repeticiones con Y kg" y el código arme las filas. En masa las 100 series eran 36 grupos (esa parte baja de 42 % a 18 %); en perder grasa casi no ahorra. Toca cómo se expresan las pirámides.
- [x] **Probar en producción** (**Vos**): una rutina nueva de 4 días o más y una semana siguiente; mirar `generation_logs` en Neon. **Rutina nueva hecha el 2026-11-18:** masa, intermedio, 4 días, torso/pierna, un solo intento, 53 s, sin avisos, 9/8/9/8 ejercicios con 3 series cada uno, todas con peso, 12 series por grupo grande (R3 cumplida). **Semana siguiente hecha el 2026-11-21:** dos generaciones `week_close` (4 y 5 días), un intento cada una, sin avisos, 60 y 63 s; el contenido (subidas de peso y mismos ejercicios) no se revisó a mano. **Perder grasa con PPL, hecha el 2026-11-29:** avanzado, 6 días, un intento, 67 s, `ok_con_avisos` (R20, R34 y Reparto). Cumple R17 (25 min de cardio todos los días, una máquina distinta por día), el split PPL (face pull en el tirón, decisión 132), R3 (pecho 14 series, espalda 14, hombros 20 y cuádriceps 14; isquios y glúteos llegan con las indirectas), abdominales en 4 días y peso en todo lo que lleva carga externa. Los avisos: 3 o 4 series por ejercicio (R20 pide 2 a 3), días de empuje largos (R34) y el tirón con 4 ejercicios de fuerza frente a 6 del empuje (Reparto, deducido sin correr el código). Detalles: press Arnold de 20 a 22 kg (con el salto de 2,5 kg debería ser 22,5) y 25 min seguidos de soga. **Sin probar todavía:** fuerza, mantenerme activo y cuerpo completo con el formato agrupado.
- [x] Poner al día `app/scripts/probar_cloudflare.py`, que sigue pidiendo el formato viejo con etiquetas (**IA**, chico; hecho el 2026-11-17).

### Bloque 2: ver lo que nunca se vio

- [x] **Recorrido hecho el 2026-11-17** en el navegador del panel (ancho de celular, cuenta descartable ya borrada): el festejo de fin de semana, la propuesta sin Avisos, el cronómetro, "¡Listo el Día N!", el tilde en lectura y reiniciar el día se ven bien. No se vio en un teléfono real. Lo que se iba a recorrer (**IA**): el festejo de fin de semana en el modo entrenar (decisión 133), la propuesta sin pestaña Avisos (134), el cronómetro (135 y el retoque del 2026-11-13), "¡Listo el Día N!" (136), el tilde en lectura (137) y reiniciar el día.
- [x] **Corregir "¡Listo el Día N!"** (reemplazado el 2026-11-29 por la pantalla única de fin del día, decisión 154; anotado el 2026-11-17; **hecho el mismo día en el código y visto en el navegador del panel: 8 discos en 2 filas de 4**: los discos se reparten parejo en filas, ver decisión 136): al terminar el día, la pantalla con la línea de discos (un disco por paso, decisión 136, `ListoElDia` en `EntrenarView.tsx`) **se ve mal, según el profesor**. **Qué pasa (Vos, 2026-11-17):** con la entrada en calor y 7 ejercicios son 8 discos: 7 quedan en una fila y el último baja solo a una segunda fila (captura del video de la demo, 1:38). **A hacer (IA):** mostrar una maqueta con la corrección antes de tocar el código (opciones: achicar los discos para que entren todos en una fila, repartirlos parejo en dos filas, o una grilla fija) y, si cambia lo decidido, actualizar la decisión 136.
- [x] Confirmar en producción que, después de generar, la propuesta se abre sola (hecho el 2026-11-18: el usuario generó una rutina de masa de 4 días en producción y la propuesta se abrió sola).
- [ ] Probar la app instalada en un iPhone: instalar, iniciar sesión, cerrar y volver a abrir (**Vos**; la IA pasa la lista de qué mirar).
- [x] "Cerrar sesión lleva a la Bienvenida" (hecho el 2026-11-18, commit `38973e6`; la sesión vencida sigue yendo al Login, decisión mía). Probado por el usuario en producción el 2026-11-19.

### Bloque 3: documentos

- [x] Decisión 141 (registro de generaciones) y una decisión nueva para "la IA no escribe las etiquetas" (la 142): escritas.
- [x] Los `(completar)` de `docs/decisiones.md`: ya no queda ninguno; los "por qué" se aprobaron el 2026-11-18. Los nuevos que redacta la IA llevan `*(borrador IA)*` hasta que el usuario los revisa.
- [x] (hecho el 2026-11-17: se cerraron #34 a #40) Tablero de GitHub: cerrar #34 y los que correspondan. Antes, iniciar sesión en `gh` en la terminal (`gh auth login`).

### Bloque 4: cierre de S6

- [x] El video pasó a público en YouTube, con la descripción y el crédito de la música (hecho el 2026-11-17).
- [x] Publicación LinkedIn final con la demo (hecha el 2026-11-17; el texto no se guarda en el repo).
- [x] Plan a 30 días **armado el 2026-11-19** (#41; el orden lo propuso la IA y el usuario lo aceptó; las tareas de abajo siguen abiertas). Va del 20/11 al 19/12:
  - **Semana 1 (20 al 26/11): cerrar lo abierto y arrancar lo que depende de otros.**
    - [x] Sábado 21/11: probar la semana siguiente en producción. **Hecho el 2026-11-21:** dos generaciones `week_close` de masa, torso/pierna (4 y 5 días), un intento cada una, sin avisos, 60 y 63 s (`generation_logs`).
    - [x] "Reabrir semana" solo si se puede (decisión 151): **probado en producción el 2026-11-21** (reabre donde se puede y el botón no aparece donde no).
    - [ ] Confirmar la etiqueta "Cerrada" (decisión 152) en producción. *(Pasa a la semana 2.)*
    - [ ] Probar la app instalada en un iPhone (decisión 116). *(Pasa a la semana 2.)*
    - [ ] *(Pasa a la semana 2.)* **Usuario:** conseguir y pedir las dos revisiones, la de un abogado (aviso legal, decisiones 138 y 139) y la de una persona de educación física (criterios `R1` a `R36` y catálogo de 127 ejercicios). **Todavía no hay nadie asignado.**
    - [x] Subir `actions/checkout` y `setup-node` (usaban Node 20, en retiro). **Hecho el 2026-11-21:** `checkout`, `setup-node` y también `setup-python` pasaron a `@v7` en `ci.yml`; se revisaron las notas de versión (ningún cambio incompatible nos afecta). El CI pasó en verde con la v7 (visto el 2026-11-29).
  - **Actualizado el 2026-11-27:** se sumaron cuatro ideas tomadas de otra app de entrenamiento (Myosin, revisada con capturas el 2026-11-25), cada una en la semana en que se toca el mismo archivo. El orden lo propuso la IA y el usuario lo aceptó. Lo que quedó abierto de la semana 1 ("Cerrada", iPhone y las revisiones) pasa a la semana 2.
  - **Actualizado el 2026-11-29:** se marcó lo hecho, se sumó el reloj de descanso (idea de Myosin hecha fuera del plan) y las tareas que dejaron las decisiones 154 y 155. El orden de las semanas 3 y 4 no cambia (la IA lo propuso y el usuario lo aceptó).
  - **Semana 2 (27/11 al 3/12): tests y dos ideas de texto.**
    - [x] Tests de pantallas completas: iniciar sesión, terminar el día (la pantalla de fin del día y su "Cerrar", decisión 154) y cerrar semana. Sumar uno del descanso que arranca solo con "Serie hecha" (decisión 155), que es lo que más cambió en el modo entrenar. — Hecho el 2026-11-30 (decisión 159): 5 tests con Playwright en `frontend/e2e/`, con `npm run e2e` y en el CI.
    - [x] **Decidir** (**Vos**) si el último día de la semana vuelve a ofrecer "Cerrar semana" en la pantalla de fin del día. — Decidido el 2026-11-29 (decisión 158): no, la semana se cierra solo desde Inicio.
    - [ ] Probar la decisión 154 (fin del día) y la 155 (descanso, también la vibración) en el Android (**Vos**); solo se vieron en el navegador del panel.
    - [ ] Revisar los "por qué" marcados `*(borrador IA)*` en `docs/decisiones.md`: 148, 152, 153, 155, 156 y 157 (**Vos**).
    - [ ] Confirmar la etiqueta "Cerrada" (decisión 152) en producción (**Vos**, viene de la semana 1).
    - [ ] Probar la app instalada en un iPhone (decisión 116; **Vos**, viene de la semana 1).
    - [ ] Conseguir y pedir las dos revisiones, abogado y educación física (**Vos**, viene de la semana 1; todavía no hay nadie asignado).
    - [x] **Reloj de descanso nuevo** (idea de Myosin, fuera del plan). Hecho el 2026-11-29 (decisión 155): arranca solo con "Serie hecha", disco de pesa, ±10 s, "Sigue:" y "¡Listo!".
    - [x] **Evolución por ejercicio** (pedido del usuario, fuera del plan). Hecho el 2026-11-29: un círculo en cada semana con dato aunque el peso no cambie, y la lista del buscador del que más hacés al que menos, con las semanas al lado (opción A de una maqueta con tres; decisiones 156 y 157). Falta verlo en producción.
    - [ ] Más tests de `lib/format.ts`.
    - [x] **"Para qué" en cada paso de Generar rutina** (idea 1). **Hecho el 2026-11-27** (`PARA_QUE` en `GenerarRutina.tsx`, textos aprobados por el usuario; se sacó "Para empezar, 2 o 3 días.", que quedó viejo con la decisión 126). Visto en el navegador a 375 px con una cuenta descartable: objetivo, nivel, días (también principiante) y estructura; el paso de continuar o nueva no se vio (la cuenta no tenía rutinas). `frontend` *(vista existente, componente `GenerarRutina.tsx`)*
      - **Para qué:** que la persona sepa por qué se le pregunta cada cosa y qué cambia en su rutina, sin tener que adivinarlo.
      - **Cómo se accede:** "Generar rutina" desde Inicio o Entrenar, y "Nueva rutina" en Rutinas.
      - **Qué ve:** debajo del título de cada paso (continuar o nueva, objetivo, nivel, días y estructura), una línea corta en gris que dice para qué sirve ese dato.
      - **Acciones:** ninguna nueva; el paso se usa igual que antes.
      - **Datos:** textos fijos en el código, sin backend ni IA.
      - **Antes de construir:** la IA le pasa al usuario los textos de los cinco pasos y él los corrige.
      - **Criterios:** cada paso visible muestra su línea; los textos son los aprobados; en el ancho de un celular (360 px) no empujan las opciones fuera de la pantalla; el paso oculto del tiempo (`PEDIR_TIEMPO = false`) no cambia.
    - [x] **Números en "¡Listo el Día N!"** (idea 3). `frontend` *(componente `ListoElDia` en `EntrenarView.tsx`)* — Hecho el 2026-11-29 (decisión 154): terminó juntando las dos pantallas finales en una (`FinDelDia`), con los tres números en tarjetas con color y un solo botón "Cerrar". El "Cerrar semana" del último día queda solo en Inicio (decisión 158).
      - **Para qué:** que al terminar el día la persona vea en el momento cuánto hizo, sin ir a Resúmenes.
      - **Cómo se accede:** al hacer el último paso del día en el modo entrenar, antes de "Día completado".
      - **Qué ve:** además de los discos, tres números: la duración de la sesión (el reloj, sin el tiempo detenido), las series hechas y los kilos movidos (kilos × repeticiones de lo realizado; el cardio y los isométricos no suman kilos).
      - **Acciones:** ninguna nueva; "Día completado" sigue igual.
      - **Datos:** lo que el modo entrenar ya tiene cargado (sesión y series realizadas); si hace falta algo más, se trae de los endpoints que ya existen.
      - **Antes de construir:** maqueta para el usuario (dónde van los números y con qué tamaño).
      - **Criterios:** los tres números coinciden con los del Resumen del día de Progreso para la misma sesión; un día de solo cardio no muestra "0 kg" (o lo resuelve como diga la maqueta aprobada); se ve bien a 360 px.
  - **Semana 3 (4 al 10/12): partir el backend y la columna "Antes".**
    - [ ] Partir `routers/weeks.py` (1.166 líneas al 2026-11-29), con los tests como red de seguridad.
    - [x] **Columna "Antes" en la tabla de series** (idea 2). `frontend` *(componente `TablaSeries.tsx`)* — Hecho el 2026-12-24 (decisión 161): sin semana anterior la columna no aparece (en vez de "—" en todas).
      - **Para qué:** que en cada serie se vea lo que se hizo la semana anterior, para saber a qué apuntar sin mirar otra línea.
      - **Cómo se accede:** modo entrenar, "Series · kilos y reps" debajo de los discos.
      - **Qué ve:** una columna "Antes" en cada fila con lo realizado en esa serie la semana cerrada anterior de la rutina ("50 × 8"; en cardio, minutos; en isométricos, segundos) o "—" si no hay dato.
      - **Acciones:** ninguna nueva; la columna es solo de lectura.
      - **Datos:** `previous` de `GET /weeks/{id}/days/{n}`, que ya llega; sin cambios en el backend.
      - **Antes de construir:** maqueta (si la línea "Semana pasada" se queda o sale del modo entrenar lo decide el usuario).
      - **Criterios:** la serie N muestra lo realizado en la serie N de la semana anterior; una serie que no existía antes muestra "—"; la primera semana de una rutina muestra "—" en todas; la tabla no se ensancha más que la pantalla a 360 px.
  - **Semana 4 (11 al 17/12): partir el modo entrenar y la ayuda.**
    - [ ] Partir `EntrenarView.tsx` (973 líneas al 2026-11-29; el descanso ya vive en `Descanso.tsx`).
    - [ ] **Ayuda la primera vez en el modo entrenar** (idea 4; va después de partir el archivo). `frontend` *(componente nuevo dentro del modo entrenar)*
      - **Para qué:** que alguien que entra por primera vez sepa dónde está el ⓘ, la tabla de series, "Serie hecha" y el reloj de descanso. Desde la decisión 155, un cartel tiene que explicar que el descanso arranca solo al tocar "Serie hecha" y señalar la etiqueta "⏱ 1:30" (lo menos obvio de la pantalla).
      - **Cómo se accede:** sale sola la primera vez que la persona abre el modo entrenar en ese aparato.
      - **Qué ve:** de 3 a 4 carteles en orden ("1 de 4"), cada uno señalando un elemento de la pantalla con un texto corto.
      - **Acciones:** "Siguiente" en cada cartel y "Saltar" para cerrar la ayuda; no se vuelve a mostrar.
      - **Datos:** una marca en el navegador (`localStorage`, por usuario, con `try/catch`); sin backend.
      - **Antes de construir:** el usuario aprueba qué elementos se señalan y los textos, con una maqueta.
      - **Criterios:** aparece solo la primera vez; "Saltar" la cierra y no vuelve; no tapa "Serie hecha" ni la barra de abajo; sin `localStorage` (navegador privado) la pantalla funciona igual.
    - [ ] Incorporar lo que devuelvan las revisiones.
  - **Agregado el 2026-12-25:**
    - [x] La rutina manual es manual en todas sus semanas (decisión 162) y el peso de la semana siguiente de la IA lo pone el código (decisión 163). Publicadas ese día.
    - [x] Publicación LinkedIn: "Quinto avance de Spotter" ("Armarla yo" y dónde no usar IA), publicada el 2026-12-25, sin capturas.
    - [ ] Probar en producción una semana siguiente manual y una de la IA: lo superado sube un salto desde lo levantado; con cansancio o dolor en el comentario no sube nada (**Vos**).
    - [ ] Revisar los "por qué" en borrador de las decisiones 160, 161, 163 y 165 a 168 (**Vos**).
    - [ ] Activar la verificación en dos pasos de Vercel antes del 20/01/2027 (**Vos**).
    - [ ] **Dolor en las rutinas de la IA** (primero, por seguridad): con "me tiro el hombro en el press de hombros" dejó ese press con el mismo peso. Mostrar la propuesta antes de construir; el usuario la dejó para más adelante.
    - [ ] **La IA cambia ejercicios que tenía que mantener** cuando el comentario cuenta cansancio o dolor. Conviene resolverlo junto con el anterior.
    - [ ] **Días largos** en las semanas de la IA (81 a 130 min en las pruebas, con una rutina inventada): medir primero en rutinas reales.
    - [ ] **"Semana N completada" con días sin hacer:** la tarjeta de Entrenar e Inicio festeja toda semana cerrada (`entrenar/page.tsx` y `(app)/page.tsx`), aunque la decisión 152 la llama "Cerrada" si faltan días.
  - **Agregado el 2026-12-30:**
    - [x] Rutina manual como planilla en blanco, aparte de la IA (decisión 164, migración 0035).
    - [x] Migración 0035 aplicada en Neon el 2026-12-30, antes de publicar.
    - [x] 40 ejercicios nuevos aprobados, cargados e indexados en desarrollo (decisión 165; el catálogo pasa a 167).
    - [ ] Probar en producción la rutina manual y buscar los ejercicios nuevos, por ejemplo "nuca" (**Vos**).
    - [x] Sus vectores copiados a Neon el 2026-12-30 (los 167 iguales a desarrollo).
    - [x] Ícono nuevo de la app y de la pestaña: una barra cargada (decisión 166).
    - [x] Bienvenida nueva, como landing page: la mezcla de "La barra" y "La app" (decisión 167).
    - [x] Ver la Bienvenida nueva y el ícono en un teléfono real (hecho el 2026-12-30; para ver el ícono nuevo hubo que reinstalar la app).
    - [x] Código de 6 números por correo en vez de enlace, en el registro, recuperar la contraseña y cambiar el correo (decisión 168, migración 0036 en Neon). Publicado ese día.
    - [ ] Probar el código en producción con un correo real y la app instalada: que al volver del correo la pantalla siga ahí y si el teclado lo sugiere (**Vos**).
    - [ ] Opcional: borrar la variable `APP_URL` de Vercel, que ya no se usa (**Vos**).
  - **Cierre (18 y 19/12):** [ ] actualizar `CLAUDE.md` y este backlog y cerrar #41.
  - **Orden:** las revisiones van primero porque dependen de terceros; los tests antes de partir archivos para no romper sin enterarnos; cada idea va en la semana en que se toca su archivo, y la ayuda del modo entrenar después de partirlo.
  - **Para decidir después del 19/12 (ideas de Myosin que necesitan diseño del usuario):** récords personales (peso real máximo, no un 1RM estimado; se relaciona con "Logros y récords personales" de Ideas futuras), "Similares" en el panel ⓘ (con la lógica de `ai/swap.py`, solo informativo) y las series por músculo como barras con la franja de R3 en Progreso (cambia lo elegido en la decisión 92).
  - **Hecho desde que la demo pasó a público (17 al 19/11):** decisiones 143 a 153 (cardio fuera de masa y fuerza, singular y plural en el catálogo, series agrupadas, cuenta de R3, pantalla de cupo agotado de Cloudflare, Cerrar sesión a la Bienvenida, eliminar rutina y semana, "Reabrir semana" solo si se puede, etiqueta "Cerrada", cantidad de sesiones en el calendario), CI con GitHub Actions y Vitest, Next 16.4.6 y "¡Listo el Día N!" con los discos parejos.

## Tareas definidas que siguen (resumen)

La definición completa de cada una está en su issue de GitHub.

| Tarea | Dónde se accede | Depende de |
|---|---|---|
| ~~Cerrar semana (#47)~~ | Hecho: botón en la pantalla de la semana activa, con aviso de los días sin completar | — |
| ~~Generar semana nueva (#27)~~ | Hecho: al continuar una rutina desde "Generar rutina", la IA lee lo real de la última semana cerrada. Probada con Gemini real | — |
| Nota de cómo me sentí (#46), **no se hace** (decisión 71) | Al tocar "Día completado" en la vista del día | Nada |
| Esfuerzo por serie (#48), **no se hace** (decisión 74) | Campo opcional al tocar "Editar" en una serie | Nada |
| Semáforo de dolor (#51), **no se hace** (decisión 71) | Zona y gravedad en la nota del día, al elegir "con dolor" | #46 |
| Catálogo de ejercicios / RAG (#52), hecho | Cambia cómo se arma la propuesta al tocar "Generar rutina"; no es una pantalla | Consulta al profesor y revisión de una persona de educación física |
| Antes y después en las propuestas (#49) | En la vista previa de la propuesta (`/rutina/propuesta/{id}`) cuando es una semana nueva | Semana nueva (#27, hecha) |
| ~~Diseño "Disco", tema (#53)~~ | Hecho: toda la app: cambian colores, fuentes y formas sin cambiar qué hace cada pantalla | Nada |
| ~~Navegación y pantalla Entrenar (#54)~~ | Hecho: barra fija abajo en todas las pantallas con sesión; "Entrenar" reemplaza la portada actual | #53 |
| ~~Rediseño del día, las rutinas y la propuesta (#55)~~ | Hecho: `/semanas/{id}/dia/{n}`, `/rutinas` y `/rutina/propuesta/{id}` | #53 |
| ~~El día con progreso y "Semana pasada" (#56)~~ | Hecho: `/semanas/{id}/dia/{n}` | — |
| ~~Modo entrenar (#57)~~ | Hecho: "Empezar día N" en Entrenar, o "Entrenar serie por serie" en el día; `/semanas/{id}/dia/{n}/entrenar` | — |
| ~~Día compacto y entrar al ejercicio (#58)~~ | Hecho: `/semanas/{id}/dia/{n}` y `.../entrenar?ejercicio=K`; la barra de navegación | — |
| ~~Reloj de descanso (#59)~~ | Hecho: botón redondo junto a "Serie hecha", dentro del ejercicio; franja arriba de la barra | — |
| ~~Elegir camino A o B (#43)~~ y ~~formulario de rutina actual (#44)~~ | No se hicieron así: volvió como "Armarla yo" (decisión 160, #72, hecha) | — |
| ~~Editar la semana a mano (#13)~~ | No se hace: el plan solo lo cambia la IA, con la semana nueva | — |

**Decisiones pendientes del usuario:** ninguna abierta: el profesor aprobó el RAG de #52 (2026-10-26). (Cerradas el 2026-10-14, decisiones 59 a 64: series por ejercicio, R5b, R20/R24/R25, R30 "no implementada", avisos y ejercicios repetidos. Resueltos antes: los botones Cerrar semana y Generar, y que el plan no se edita a mano.)

## Hecho el 2026-10-14 y 15 (fuera de los issues, con su decisión)

- [x] Catálogo con RAG: 167 ejercicios, pgvector, recuperación y validación (decisión 58, #52).
- [x] Cambiar un ejercicio de la propuesta por otro del catálogo (decisión 65).
- [x] Reabrir una semana cerrada, y dos opciones claras al terminar la semana, en Entrenar e Inicio (decisión 66).
- [x] Una sola generación a la vez, pantalla de carga completa y pantalla de "aceptado" (decisión 67).
- [x] Un ícono por objetivo de rutina (decisión 68).
- [x] Evolución de cada ejercicio por fecha, acumulando todas las rutinas (decisión 69).
- [x] Pantalla del día: pasar al día anterior o al siguiente con barritas y flechas.
- [x] ~~Cambiar un ejercicio ya aceptado en la semana activa~~: **no se hace** (2026-10-26).

## Anotado el 2026-10-15 (para hacer; el usuario pidió agendarlas)

Surgieron al probar los asistentes, la barra con tres botones y Inicio. Cada una dice qué está claro y qué falta decidir; **no se construyen sin que el usuario vea antes una maqueta** (reglas de trabajo del proyecto). Sin issues de GitHub todavía: se crean cuando el usuario lo confirme.

- [ ] **Rediseño de los botones y accesos al estilo Disco** `frontend`
  - **Para qué:** los accesos de Inicio ("Tus rutinas", "Nueva rutina", "Resúmenes semanales", "Estadísticas por ejercicio") y otros botones se ven genéricos frente a la estética que se fue formando (discos, tinta, píldoras, Barlow Condensed). El usuario duda de que estén de acuerdo.
  - **Alcance a revisar:** accesos de Inicio, y el botón "Nueva rutina" de Rutinas (hoy chico, arriba a la derecha; opciones mostradas el 2026-10-15: A tarjeta punteada arriba, **B botón ancho abajo, la tentativa**, C "+" flotante).
  - **A definir:** forma y jerarquía de los botones (principal, secundario, de acceso), qué ícono o disco lleva cada acceso y cuántos van por fila.
  - **Criterios:** maqueta aprobada por el usuario antes de tocar el código; mismos colores y fuentes que el resto; sin perder las etiquetas accesibles.

- [x] ~~**Pausar la rutina activa y ver otra, desde Rutinas**~~ **No se hace** (decisión del usuario, 2026-10-15): se consideró innecesaria. Hoy se cubre cerrando la semana (cierre manual, que se puede reabrir) y empezando otra rutina; la anterior queda "lista para continuar". Se reabre solo si aparece un caso real. Detalle de lo que se evaluó, como referencia: `frontend` `backend`
  - **Para qué:** poder tener otra rutina a mano sin cerrar la semana en curso, con **una sola activa a la vez**.
  - **Cómo se accede:** botón en Rutinas (en la tarjeta de la rutina o en su detalle).
  - **Depende de una decisión del usuario, todavía abierta:** hoy no se puede generar ni empezar otra rutina con una semana en curso (409). Opciones planteadas: (1) dejarlo como está; (2) crear la nueva **en espera** y activarla al cerrar la actual; (3) **pausar** la semana en curso y alternar. Recomendación de la IA: la 2, porque respeta que cerrar sea manual y que la IA analice la semana. Falta también si puede haber más de una en espera.
  - **Impacto técnico si se hace:** estado nuevo de semana en la base (migración 0019), y cambios en Rutinas, Inicio y Entrenar.

- [ ] **Estadísticas y Progreso con la estética de la app** `frontend`
  - **Para qué:** cómo se muestran lo hecho, lo no hecho, lo que se llegó y lo que no se llegó ("Cómo te fue": cuadros verde y amarillo con "superaste" y "no llegaste", frases con flechas) y el gráfico de evolución tiene una estética distinta a la del resto.
  - **Alcance:** las dos pantallas de Progreso (Resúmenes semanales y Estadísticas por ejercicio).
  - **A definir:** cómo se ven "hecho / no hecho / llegó / no llegó" con los discos y la paleta Disco (rojo hecho, verde cumplido, amarillo aviso), sin que el rojo signifique error.
  - **Criterios:** maqueta aprobada; los estados se entienden sin leer el texto.

- [x] **Verificar el correo y recuperar la contraseña** `backend` `frontend`: hecho el 2026-10-16 (decisión 81) (#65). "Cambiar correo" y "Borrar cuenta" se hicieron el 2026-10-26 (decisiones 96 y 97); para producción falta la cuenta de Gmail de Spotter
- [x] **Elección de minutos por sesión (apagada desde decisión 90)** `backend` `frontend` `ia`: el paso con rueda se implementó el 2026-10-17 (decisión 82) y después se ocultó. `session_minutes` se conserva por compatibilidad, pero no limita la generación. El contador en modo entrenar y la duración medida en Calendario y Resumen semanal siguen activos.
- [x] **Seguimiento semanal del peso** `backend` `frontend`: hecho el 2026-10-23 (decisión 87, lo pidió el profesor). Peso y grasa corporal opcional con fecha, cargados al cerrar la semana o en Progreso → Cuerpo; IMC calculado; la IA no los usa.
- [x] **Reparto de las series, tiempo informativo y elección del split** `backend` `frontend` `ia`: hecho el 2026-10-23 (decisiones 90 y 91). El asistente ofrece Full Body, torso/pierna o PPL solo cuando la combinación de nivel, objetivo y días es compatible; el backend valida la estructura, la guarda en la rutina y reintenta propuestas que no cumplen. La duración es informativa. El informe original está en `Spotter-investigaciones/reports/Reparto de series por split.md` (fuera del repo).
  - **Para qué:** hoy, si alguien olvida la contraseña, no tiene cómo volver a entrar.
  - **Cómo se accede:** enlace "Olvidé mi contraseña" en el inicio de sesión.
  - **A definir:** cómo llega el enlace (correo) y con qué servicio; **verificar en la fuente oficial** si el plan gratuito del servicio alcanza antes de elegirlo; vencimiento del enlace; si cierra las sesiones abiertas.
  - **Datos:** un token de un solo uso con vencimiento, guardado hasheado. La contraseña se sigue guardando con argon2.
  - **Criterios:** el enlace funciona una sola vez y vence; la respuesta es igual exista o no el correo (no revela cuentas); tests.

- [ ] **Encabezado de Inicio: el logo** `frontend` `docs` — *la fecha se sacó el 2026-10-16 (a pedido del usuario: "la fecha ahí no me gusta")*
  - **Para qué:** ordenar lo de arriba de Inicio ("Hola, nombre"): el usuario no sabe si la **fecha** va ahí, un poco más abajo o en otro lado, y si el **logo** va arriba del nombre, a la izquierda, o solo en Inicio.
  - **Primer paso: investigación de diseño** (referencias de apps y sitios similares, jerarquía del encabezado, uso del logo) y recién después propuesta con maquetas.
  - **A definir:** posición y tamaño del logo, y si el logo se repite en otras pantallas. El logo ya no es provisorio (decisión 76, 2026-10-16: SPOTTER con la O hecha un disco rojo). Queda abierto lo del amarillo sobre fondo claro.
  - **Criterios:** maqueta aprobada por el usuario; el encabezado no repite información de "Hoy te toca".

### Definidas el 2026-10-15 (listas para decidir y construir)

- [x] **Progreso: lo hecho frente a lo que tocaba, por ejercicio** `backend` `frontend` — **hecho el 2026-10-15**, con la decisión del usuario de comparar **contra lo planificado** (no contra la semana pasada). `GET /weeks/{id}/summary` suma `sets` (lo planificado y lo real de cada serie) y la lista plegada de "Cómo te fue" muestra "Hiciste 1 × 12 · 42,5 kg / Tocaba 1 × 10 · 40 kg" cuando difiere. Comparar contra la semana pasada (`previous`) queda como mejora posible. Plan original:
  - **Para qué:** hoy "Cómo te fue" dice solo la palabra ("superaste", "como estaba", "no llegaste"). Falta el número: cuánto subió, o cuánto faltó.
  - **Cómo se accede:** Progreso, pestaña "Resúmenes semanales" (sin pantalla nueva).
  - **Qué ve el usuario:** en cada fila del ejercicio, además del disco y la palabra, el mejor valor de la semana ("62,5 kg") y la diferencia ("+2,5").
  - **El dato que falta, con precisión:** `GET /weeks/{id}/summary` devuelve por ejercicio solo `name`, `kind` y `signal` (`ExerciseResultOut`). Para mostrar el número hay que sumar, por ejercicio:
    - `unit`: `"kg"`, `"reps"`, `"s"` o `"min"` (la misma que ya usa `GET /exercises/{id}/history`, según el tipo de ejercicio).
    - `best`: el mejor valor realizado esa semana (el mayor peso en un ejercicio de fuerza, repeticiones, segundos o minutos).
    - `previous`: el mejor valor de la **semana cerrada anterior** de la misma rutina (nulo si no hay).
    - Opcional, `planned`: el valor planificado (el mismo cálculo que ya usa `signal`).
  - **Qué ya existe:** el mejor valor por semana y por ejercicio se calcula en `GET /exercises/{id}/history` (decisión 69) y lo planificado frente a lo real, en `ai/history.py`. No hace falta tabla ni migración: es leer y devolver lo que ya se calcula.
  - **Decisión pendiente del usuario:** la diferencia, ¿contra **la semana pasada** (progreso real) o contra **lo planificado** (coincide con la señal)? Recomendación: contra la semana pasada, y la palabra ("superaste") sigue diciendo lo de lo planificado.
  - **Criterios de aceptación:** el endpoint devuelve `unit`, `best` y `previous`; un ejercicio sin semana anterior no muestra diferencia; un ejercicio "sin registrar" no muestra número; las unidades se leen bien (kg, reps, s, min); tests del cálculo con y sin semana anterior.

- [x] **Calendario de entrenamientos** `backend` `frontend` — **hecho el 2026-10-15** (`GET /calendar?month=&tz=`, `Calendario.tsx`, pestaña en Progreso y acceso en Inicio; 9 tests). Queda decidido que un día reabierto no se marca.
  - **Para qué:** ver de un vistazo en qué días de la semana y del mes se entrenó, con los días entrenados marcados.
  - **Cómo se accede:** Progreso, como tercera pestaña ("Resúmenes semanales", "Estadísticas" y **"Calendario"**), en `/progreso/calendario`; y un acceso más en la sección "Tu progreso" de Inicio.
  - **Es histórico (decisión del usuario, 2026-10-15):** muestra **todo lo entrenado desde el primer día**, juntando todas las rutinas (como las Estadísticas, decisión 69). No se limita a la semana ni a la rutina en curso.
  - **Qué ve el usuario:** un mes en cuadrícula de 7 columnas (lunes primero), con un **disco verde** en cada día en que completó un día de entrenamiento, el día de hoy con **aro azul**, y el nombre del mes con flechas para pasar al anterior o al siguiente. Se puede ir hacia atrás hasta **el mes del primer entrenamiento** (más atrás no hay nada) y no más allá del mes actual. Arriba del mes, un contador: cuántos días entrenó ese mes y en total.
  - **Acciones:** pasar de mes; tocar un día marcado para ver debajo qué se hizo ese día ("Día 2 · Cuerpo completo B", la rutina y la semana), con enlace al día. Solo lectura.
  - **Vista y componentes:** una página `progreso/calendario/page.tsx`, un componente `Calendario.tsx` (la cuadrícula) y se reutiliza `Disco` y `Flecha`; las pestañas se agregan en `PestanasProgreso.tsx`.
  - **Datos:** ya existen. `workout_sessions.finished_at` es cuándo tocó "Día completado"; el día del plan, la semana y la rutina salen de `plan_days`, `week_plans` y `routines`. Falta un endpoint de lectura, por ejemplo `GET /calendar?month=2026-10`, que devuelve las sesiones terminadas del mes (fecha y hora, `week_id`, `day_index`, título, nombre de la rutina) y, junto con eso, `first_month` (el mes del primer entrenamiento, para saber hasta dónde se puede retroceder) y `total_days` (los días entrenados en total). Se pide un mes por vez, así que el historial largo no pesa. Sin migración.
  - **Cuidado con la zona horaria:** `finished_at` se guarda con zona horaria y el perfil no guarda la del usuario. Una sesión terminada a las 22:00 en Argentina cae en el día siguiente en UTC. Propuesta: el endpoint devuelve el instante tal cual y **el navegador agrupa por día local**.
  - **Decidido por el usuario (2026-10-15):**
    - **Qué cuenta como "entrenó":** el día en que tocó **"Día completado"** (`finished_at`), no la primera serie.
    - **Dos días completados el mismo día del calendario:** se ve **un solo marcado**; son los días en que fue al gimnasio.
    - **El calendario no depende del plan:** el "Día 1" de una rutina puede ser cualquier día de la semana, no necesariamente el lunes. Por eso el calendario muestra fechas reales y no intenta ubicar "Día 1, Día 2" en lunes, martes, etc.
  - **Todavía a decidir:** si un día reabierto deja de marcarse (propuesta: sí, porque `finished_at` vuelve a quedar vacío).
  - **Criterios de aceptación:** un día completado aparece marcado en su fecha local; se puede retroceder hasta el mes del primer entrenamiento y no más; una sesión de una rutina vieja o ya terminada también aparece; dos días completados el mismo día se marcan una sola vez; un día reabierto no aparece; las sesiones de otro usuario no aparecen; el cambio de mes funciona y no pide más de un mes por vez; el día de hoy se distingue; tests del endpoint (mes con y sin sesiones, borde de mes y zona horaria).

## Ideas para después (fuera del MVP, sin definir)

Ideas anotadas durante el diseño. No son tareas todavía: antes de convertirlas en issues hay que definirlas (qué ve el usuario, qué acciones tiene, criterios de aceptación).

- **Sistema de rachas por día, semana y mes.** Premiar la constancia, apoyado en el botón "Día completado" (sesión terminada) para que el usuario sienta satisfacción y motivación.
  - A definir: qué cuenta como día cumplido, como semana cumplida y como mes cumplido; qué rompe una racha; dónde se muestra.
  - Punto a decidir: la racha diaria debería contar los **días planificados**, no los días del calendario, para que un día de descanso no la rompa.
  - Se podría calcular con datos que ya existen (sesiones terminadas y series reales), sin tablas nuevas.
- **Calendario de entrenamientos** (idea del usuario, 2026-10-15; **ya definida como tarea**, ver "Definidas el 2026-10-15"). Un calendario donde se ven marcados los días en que se entrenó, para ver de un vistazo qué días de la semana (y del mes) se cumplió.
  - Los días del plan se llaman "Día 1, Día 2" y no son del calendario (decisión de producto); el calendario mostraría las **fechas reales** en que se completó cada día (`workout_sessions.finished_at`, que ya se guarda), sin cambiar ese criterio.
  - A definir: dónde vive (una tercera pestaña de Progreso, o en Inicio), si es vista de semana, de mes o las dos, cómo se marca un día entrenado (con el disco verde de "completado", igual que en el resto) y qué muestra al tocar un día (qué día del plan fue y cuánto duró).
  - Punto a decidir: qué hacer con un día completado que se reabrió después, y con dos días completados el mismo día del calendario.
  - Se puede construir con datos que ya existen, sin tablas nuevas ni IA; lo nuevo sería un endpoint de lectura de las fechas. Se relaciona con la idea de rachas (arriba): el calendario sería su vista natural.
- **Logros y récords personales** (relacionado con las rachas): marcas como "mejor peso en press banca".
- **Mapa muscular** (idea del 2026-10-18, sin definir ni decidir; el usuario la dejó para después): un dibujo plano del cuerpo, de frente y de espalda, con los músculos de cada ejercicio pintados (principal fuerte, secundarios suaves), usando `primary_muscle` y `secondary_muscles` del catálogo, sin guardar imágenes por ejercicio. Se probó un dibujo propio en Figma (no gustó) y un candidato de código abierto, [react-body-highlighter](https://github.com/giavinh79/react-body-highlighter) (MIT, 19 grupos; habría que dejar su aviso de copyright y verificar la licencia de los polígonos de [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter)). A decidir: dónde se ve (Cómo hacerlo, la propuesta o las estadísticas) y que una persona de educación física revise los músculos. El archivo de Figma quedó en los borradores.
- **Entrada por voz** para contar cómo se sintió el usuario (hoy solo texto y botones rápidos).
- **Notificaciones al usuario.** Avisos que ayudan a seguir el plan, por ejemplo: "Hoy te toca el Día 3", "Tenés pendiente el Día 2" o "Te salteaste el Día 4".
  - A definir: por qué canal llegan (dentro de la app, correo, avisos del navegador o del celular), cuándo se envían, qué eventos las disparan y cómo se desactivan.
  - Punto a decidir: respetar el control del usuario. Como el cierre de la semana es manual y los días se llaman "Día 1, Día 2" (no lunes ni martes), los avisos deberían **sugerir** ("completaste todos los días, ¿cerrar la semana?") y nunca hacer nada solos.
  - Se podrían calcular con datos que ya existen (el plan activo y las sesiones terminadas); lo nuevo sería el envío y las preferencias del usuario.
- **Ideas que surgieron el 2026-10-13, sin definir ni decidir** (el usuario las dejó para después):
  - **Un color por objetivo de la rutina** (fuerza rojo, masa azul, perder grasa amarillo, condición general verde, mantenerme activo gris), siempre como **anillo** (disco hueco) y nunca como relleno, para no chocar con el rojo y el verde de los estados (decisión 49). Se vería en el disco que asoma en las franjas, en Rutinas, en el reloj y en las barras de progreso.
  - **Preguntar al tocar "Día completado" con ejercicios sin registrar:** "¿Los hiciste como estaban planificados?", con "Sí, marcar todo" o "No, completar igual". Surgió al probar: una semana con los días completados pero sin series llega a la IA y a Progreso como "sin registrar".
  - **PWA (instalable) y despliegue:** `app/manifest.ts` con nombre, ícono (propuesta: disco rojo sobre tinta) y `display: "standalone"` para abrirla sin la barra del navegador; requiere HTTPS al publicar (S5). Para tiendas: Google Play con una TWA (PWABuilder) es un paso chico; la App Store necesita Capacitor y puede rechazarla. Costos de las tiendas sin verificar.
  - **Evitar el cartel de traducción de Chrome** con `<meta name="google" content="notranslate">`.
- **Reloj o cronómetro en el día de entrenamiento** (idea del usuario, 2026-10-12). **Ya es tarea: #59** (decisión 48, reloj de descanso circular); lo que sigue queda como historial de la idea. Para controlar el **descanso entre series** y el **tiempo de los ejercicios isométricos** (plancha) sin salir de la pantalla del día.
  - **Lo activa el usuario** (decisión del usuario): el reloj nunca arranca solo ni se dispara al marcar una serie como hecha; el usuario lo inicia con un botón cuando quiere usarlo.
  - A definir: si es una cuenta regresiva que arranca con el descanso del ejercicio (`rest_seconds`) o con los segundos de la serie isométrica (`duration_seconds`), un cronómetro libre, o las dos; qué pasa al llegar a cero (aviso sonoro o vibración, pasar a la serie siguiente); y si lo medido en un isométrico se guarda como lo realizado.
  - Punto a decidir: dónde vive. En la fila de cada serie (un botón por serie) o como una barra fija al pie del día, que sirve para todas.
  - Detalle técnico a tener en cuenta: en el celular, la pantalla se apaga y el navegador pausa los temporizadores; el tiempo debería calcularse con la hora de inicio y no contando segundos, y el sonido o la vibración necesitan un permiso del navegador.
  - Se podría construir con datos que ya existen (`plan_exercises.rest_seconds` y `plan_sets.duration_seconds`), sin tablas nuevas ni llamadas a la IA.
