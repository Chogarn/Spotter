# Modelo de datos de Spotter

Este documento define las tablas de la base de datos (PostgreSQL). Parte del flujo descrito en [`flujo-app.md`](flujo-app.md) y es la base para los modelos de SQLAlchemy y las migraciones de Alembic.

## Estado de implementación

Las migraciones de Alembic crean estas tablas por etapas:

| Migración | Tablas | Estado |
|---|---|---|
| `0001` núcleo | `users`, `profiles`, `exercises`, `week_plans`, `plan_days`, `plan_exercises`, `workout_sessions`, `set_entries` | Implementada |
| `0002` fin de sesión y cierre de semana | Agrega `week_plans.closed_at` y `workout_sessions.finished_at` | Implementada |
| `0003` series planificadas e indicaciones | Crea `plan_sets`; agrega `plan_exercises.execution_notes` y `set_entries.plan_set_id`; quita `sets`, `reps` y `target_weight_kg` de `plan_exercises` | Implementada |
| `0008` etiquetas de ejercicio | Agrega a `exercises` las etiquetas cerradas de R13: `region`, `direction`, `primary_muscle`, `secondary_muscles`, `mechanic`, `equipment` y `level` | Implementada |
| `0007` descanso y movilidad | Agrega `plan_exercises.rest_seconds` (descanso entre series) y `plan_days.mobility_notes` (texto de movilidad y equilibrio) | Implementada |
| `0006` sin duración de sesión en el perfil | Quita `profiles.session_minutes`: la duración de la sesión la determina la IA | Implementada |
| `0005` sin días por semana en el perfil | Quita `profiles.days_per_week` y su restricción: la cantidad de días se calcula a partir de `plan_days` | Implementada |
| `0004` cardio con duración | Agrega `exercises.kind` y `duration_minutes` en `plan_sets` y `set_entries`; hace opcionales `reps` (en ambas) y `set_entries.weight_kg`; agrega la restricción "repeticiones o minutos" | Implementada |
| `0009` IA | Crea `plan_proposals` y `ai_calls` (los topes de Gemini se calculan contando `ai_calls`, que no se borra) | Implementada |
| `0010` isométricos | Agrega `exercises.kind = isometric` y `duration_seconds` en `plan_sets` y `set_entries`; la restricción pasa a "repeticiones, minutos o segundos (exactamente una)" | Implementada |
| `0011` ejercicios completados | Crea `exercise_completions`: qué ejercicios cerró el usuario con "Marcar como hecho" (quedan bloqueados hasta reabrirlos) | Implementada |
| `0012` objetivo y nivel por semana | Agrega `week_plans.goal` y `level` (copiados del perfil) y quita `profiles.level`, `goal` y `equipment` | Implementada |
| `0013` rutinas | Crea `routines` (nombre, objetivo y nivel); agrega `week_plans.routine_id` (obligatoria) y quita `week_plans.goal` y `level`, que pasan a la rutina. Una rutina por cada objetivo y nivel que ya existían | Implementada |
| `0014` comentario al cerrar la semana | Agrega `week_plans.closing_note` (texto opcional, hasta 1.000 caracteres) | Implementada |
| `0015` sin camino B | Quita `week_plans.origin` y `week_plans.original_routine`, y el tipo `improve` de propuestas y llamadas a la IA (decisión 40) | Implementada |
| `0016` días por semana en la rutina | Agrega `routines.days_per_week` (2 a 6): el usuario elige cuántos días entrena (decisión 52) | Implementada |
| `0017` catálogo con vectores | Habilita la extensión `vector` de pgvector, crea `catalog_embeddings` (un vector de 768 dimensiones por ejercicio del catálogo) y suma el tipo `embed` a `ai_calls` (decisión 58) | Implementada |
| `0018` fecha de nacimiento | Suma `profiles.birth_date` (nula); la edad pasa a calcularse desde ella y `age` se conserva para perfiles viejos | Implementada |
| `0019` carga y dolor por ejercicio | Suma `exercise_completions.load_feel` y `pain` (nulas): lo que la persona marca al terminar un ejercicio (decisión 74) | Implementada |
| `0021` correo verificado y recuperación | Suma `users.email_verified_at` y crea `pending_registrations` (registros que esperan verificar el correo), `password_resets` (enlaces de recuperación de un solo uso) y `email_log` (cada correo enviado, para los topes); marca como verificadas las cuentas existentes (decisión 81) | Implementada |
| `0022` tiempo de la sesión | Agrega `routines.session_minutes` (30 a 120; dato guardado y apagado desde decisión 90) y `workout_sessions.started_at`: cuándo tocó "Empezar día" (decisión 82) | Implementada |
| `0024` estructura de entrenamiento | Agrega `routines.split_type` para guardar Full Body, torso/pierna o PPL (decisión 91) | Implementada |
| `0023` mediciones de cuerpo | Crea `body_measurements`: el peso (y la grasa corporal, opcional) de cada día, cargados a mano; parte del peso actual de cada perfil (decisión 87) | Implementada |
| `0025` borrar cuenta | `ai_calls.user_id` pasa a opcional con `SET NULL`: al borrar un usuario sus llamadas a la IA quedan sin dueño y siguen contando para los topes (decisión 96) | Implementada |
| `0026` cambiar correo | Crea `email_changes` (un pedido de cambio de correo por usuario, con el código en hash y vencimiento de 24 horas; decisión 97) | Implementada |
| `0027` aductores, antebrazo y tibial | Suma `adductors`, `forearm` y `tibialis` al enum de músculos (grupos complemento; decisión 99) | Implementada |
| `0028` objetivos unificados | "Condición general" pasa a "mantenerme activo" en rutinas y propuestas; el objetivo queda en 4 valores (decisión 100) | Implementada |
| `0029` intentos de login | Crea `login_attempts` (correo, IP y hora de cada intento fallido) para el límite de intentos del login (decisión 106) | Implementada |
| `0030` pausa del día | Agrega `workout_sessions.paused_at` (desde cuándo está detenido el día) y `paused_seconds` (los segundos detenidos acumulados, que no cuentan en la duración; decisión 121) | Implementada |
| `0031` entrada en calor | Agrega `workout_sessions.warmup_minutes`: los minutos que midió el cronómetro de la entrada en calor al tocar "Finalizar" (vacío si no se hizo; decisión 122) | Implementada |
| `0032` consentimientos | Agrega `profiles.legal_notice_version` (la versión del aviso aceptada), `health_consent_at` y `health_consent_version` (el consentimiento de datos de salud; en blanco si se retiró; decisión 138) | Implementada |
| `0033` vectores de consulta | Crea `query_embeddings`: el vector de la consulta del RAG por objetivo y nivel (12), para no llamar a una API de embeddings al generar (decisión 139) | Implementada |
| `0020` cambio de contraseña | Suma `users.password_changed_at` (nula): al cambiar la contraseña se cierran las sesiones de los demás aparatos (decisión 80) | Implementada |
| `0035` rutina manual sin objetivo | `routines.goal` y `level` pasan a ser opcionales (vacíos en la rutina manual) y `days_per_week` va de 1 a 7 (decisión 164) | Implementada |
| `0036` códigos por correo | `attempts` en `pending_registrations`, `password_resets` y `email_changes`; `password_resets.token_hash` deja de ser único; `login_attempts.kind` (decisión 168) | Implementada |
| Cuando haga falta | `body_weight_logs` | Pendiente |

## Diagrama

```mermaid
erDiagram
    USERS ||--|| PROFILES : tiene
    USERS ||--o{ BODY_WEIGHT_LOGS : registra
    USERS ||--o{ ROUTINES : tiene
    ROUTINES ||--o{ WEEK_PLANS : agrupa
    USERS ||--o{ WEEK_PLANS : tiene
    USERS ||--o{ WORKOUT_SESSIONS : entrena
    USERS ||--o{ PLAN_PROPOSALS : recibe
    USERS ||--o{ AI_CALLS : genera
    WEEK_PLANS ||--o{ PLAN_DAYS : incluye
    WEEK_PLANS ||--o{ PLAN_PROPOSALS : origina
    PLAN_DAYS ||--o{ PLAN_EXERCISES : contiene
    PLAN_EXERCISES ||--o{ PLAN_SETS : "se divide en"
    PLAN_SETS |o--o{ SET_ENTRIES : "se compara con"
    EXERCISES ||--o{ PLAN_EXERCISES : "se planifica en"
    EXERCISES ||--o{ SET_ENTRIES : "se realiza en"
    PLAN_DAYS |o--o{ WORKOUT_SESSIONS : "se entrena como"
    WORKOUT_SESSIONS ||--o{ SET_ENTRIES : contiene
    PLAN_EXERCISES |o--o{ SET_ENTRIES : "se compara con"
    WORKOUT_SESSIONS ||--o{ EXERCISE_COMPLETIONS : cierra
    PLAN_EXERCISES ||--o{ EXERCISE_COMPLETIONS : "se cierra en"

    USERS {
        int id PK
        string email UK
        string password_hash
        string name
        datetime created_at
    }
    PROFILES {
        int user_id PK
        int age
        date birth_date
        decimal weight_kg
        int height_cm
        string sex
        text limitations
        datetime legal_notice_accepted_at
        string legal_notice_version
        datetime health_consent_at
        string health_consent_version
    }
    BODY_WEIGHT_LOGS {
        int id PK
        int user_id FK
        decimal weight_kg
        datetime logged_at
    }
    EXERCISES {
        int id PK
        string name
        string name_normalized UK
        string muscle_group
        string kind
        string region
        string direction
        string primary_muscle
        json secondary_muscles
        string mechanic
        string equipment
        string level
        datetime created_at
    }
    ROUTINES {
        int id PK
        int user_id FK
        string name
        string goal
        string level
        datetime created_at
    }
    WEEK_PLANS {
        int id PK
        int user_id FK
        int routine_id FK
        date week_start
        datetime closed_at
        text closing_note
        string status
        text ai_summary
        datetime created_at
    }
    PLAN_DAYS {
        int id PK
        int week_plan_id FK
        int day_index
        string title
        text mobility_notes
    }
    PLAN_EXERCISES {
        int id PK
        int plan_day_id FK
        int exercise_id FK
        int position
        text execution_notes
        int rest_seconds
        text reason
        bool edited_by_user
    }
    PLAN_SETS {
        int id PK
        int plan_exercise_id FK
        int set_number
        int reps
        int duration_minutes
        int duration_seconds
        decimal target_weight_kg
    }
    WORKOUT_SESSIONS {
        int id PK
        int user_id FK
        int plan_day_id FK
        datetime performed_at
        datetime finished_at
        string feeling
        text notes
    }
    SET_ENTRIES {
        int id PK
        int session_id FK
        int plan_exercise_id FK
        int plan_set_id FK
        int exercise_id FK
        int set_number
        int reps
        int duration_minutes
        int duration_seconds
        decimal weight_kg
        int effort
    }
    EXERCISE_COMPLETIONS {
        int id PK
        int session_id FK
        int plan_exercise_id FK
        datetime completed_at
    }
    PLAN_PROPOSALS {
        int id PK
        int user_id FK
        int week_plan_id FK
        string kind
        text request_text
        json proposed_changes
        string status
        datetime created_at
        datetime resolved_at
    }
    AI_CALLS {
        int id PK
        int user_id FK
        string kind
        datetime created_at
    }
```

## Tablas

### users
Cuenta del usuario.

| Campo | Detalle |
|---|---|
| id | Clave primaria |
| email | Único |
| password_hash | Hash argon2 de la contraseña, nunca en texto plano (la cuenta de desarrollo anterior al login tenía un texto de relleno, `sin-login`, que no permite iniciar sesión) |
| name | Nombre |
| created_at | Fecha de alta |
| email_verified_at | Cuándo se verificó el correo. La cuenta solo se crea al verificarlo; las que existían antes de la migración 0021 se marcaron como verificadas (decisión 81) |
| password_changed_at | Cuándo cambió la contraseña por última vez (nula = nunca). Una sesión emitida antes de ese momento no vale: así cambiar la contraseña cierra las sesiones de otros aparatos (decisión 80) |

### pending_registrations
Un registro que espera que se verifique el correo (decisión 81). **El usuario todavía no existe.** Volver a registrarse con el mismo correo reemplaza la fila.

| Campo | Detalle |
|---|---|
| email | Único |
| name, password_hash | Lo que escribió; la contraseña ya como hash argon2 |
| token_hash | HMAC del código de 6 números, con `JWT_SECRET`; el código nunca se guarda. Único |
| attempts | Cuántas veces se probó el código: 5 como máximo |
| expires_at | A los 15 minutos; se puede pedir otro |

### email_changes
Un pedido de cambio de correo (decisión 97). **El correo del usuario no cambia hasta que se escribe el código**, que llega a la dirección nueva. Una fila por usuario: un pedido nuevo reemplaza al anterior.

| Campo | Detalle |
|---|---|
| user_id | Dueño del pedido (se borra con el usuario) |
| new_email | El correo nuevo |
| token_hash | HMAC del código de 6 números, con `JWT_SECRET`; el código nunca se guarda. Único |
| attempts | Cuántas veces se probó el código: 5 como máximo |
| expires_at | A los 15 minutos; se puede pedir otro |

### password_resets
Un código para elegir una contraseña nueva. De un solo uso: `used_at` se llena al usarlo, y pedir otro anula los anteriores sin usar.

| Campo | Detalle |
|---|---|
| user_id | Dueño del código (se borra con el usuario) |
| token_hash | HMAC del código de 6 números, con `JWT_SECRET`; el código nunca se guarda |
| attempts | Cuántas veces se probó el código: 5 como máximo |
| expires_at | A los 15 minutos |
| used_at | Cuándo se usó (nulo = sin usar) |

### email_log
Una fila por cada correo que la app manda, escrita **antes** de enviarlo (como `ai_calls`). De ahí salen los topes: `EMAIL_DAILY_LIMIT` por día en total y un correo por minuto por dirección.

| Campo | Detalle |
|---|---|
| kind | `verify` o `reset` |
| to_email | A quién |
| created_at | Cuándo |

### login_attempts
Una fila por cada intento de login **fallido** (decisión 106). De ahí sale el límite: 5 fallos por correo o 20 por IP en 15 minutos dan un 429. Un login correcto borra los fallos de ese correo y cada fallo nuevo borra los de más de 15 minutos.

| Campo | Detalle |
|---|---|
| email | El correo con el que se probó (exista o no) |
| ip | Desde dónde |
| kind | `login`, o `code` si fue un código del correo equivocado: se cuentan aparte (30 por IP en 15 minutos, decisión 168) |
| created_at | Cuándo |

### profiles
Datos personales del usuario. Una fila por usuario. **No tiene nivel, objetivo ni equipamiento**: el nivel y el objetivo se eligen al empezar cada rutina (viven en `routines`) y el equipamiento es siempre el de un gimnasio.

| Campo | Detalle |
|---|---|
| user_id | Clave primaria y foránea a `users` |
| age | Edad al guardar el perfil. Se conserva para los perfiles viejos y como respaldo; si hay `birth_date`, la edad que se usa y se muestra es la calculada a hoy (`Profile.current_age`) |
| birth_date | Fecha de nacimiento (nula en un perfil viejo que solo tiene la edad). La API la valida entre 14 y 100 años y calcula `age`. **Migración 0018** |
| weight_kg, height_cm | Peso corporal y altura |
| sex | Opcional; solo para ajustar cargas iniciales |
| *(sin días ni duración)* | **El perfil no tiene "días por semana" ni "duración de la sesión"**: los días se eligen por rutina y la IA decide la duración. La cantidad de días se calcula con `plan_days` |
| limitations | Lesiones o limitaciones (texto opcional) |
| legal_notice_accepted_at | Cuándo aceptó el aviso legal (la versión vigente) |
| legal_notice_version | Qué versión del aviso aceptó (`backend/app/legal.py`); si no es la vigente, la app pide aceptar de nuevo |
| health_consent_at | Cuándo dio el consentimiento de datos de salud; vacío si no lo dio o lo retiró (entonces no se genera rutina) |
| health_consent_version | Con qué versión del aviso lo dio |

### body_weight_logs
Historial del peso corporal, para ver la evolución. Cuando el usuario actualiza su peso se agrega una fila y se actualiza `profiles.weight_kg`.

### exercises
Ejercicios conocidos por la app. La tabla se completa al guardar un plan. Desde la decisión 58 los ejercicios salen del catálogo `backend/app/ai/exercises.json`; sus vectores (RAG) están en `catalog_embeddings`.

| Campo | Detalle |
|---|---|
| name | Nombre tal como lo escribió la IA o el usuario |
| name_normalized | **Único.** Minúsculas y sin tildes, para evitar duplicados |
| muscle_group | Opcional; lo propone la IA |
| kind | `strength` (series y repeticiones), `cardio` (minutos) o `isometric` (segundos, como la plancha). Por defecto `strength` |
| region | `upper`, `lower`, `core` o `full_body` (cardio y cuerpo entero) |
| direction | `push`, `pull` o `none` (piernas, core y cardio) |
| primary_muscle | `chest`, `back`, `shoulders`, `biceps`, `triceps`, `quadriceps`, `hamstrings`, `glutes`, `calves`, `core`, `adductors`, `forearm`, `tibialis` o `full_body` |
| secondary_muscles | Lista de músculos secundarios (los mismos valores). Vacía por defecto. Se cuenta a 0,5 (R5). La valida Pydantic, no la base |
| mechanic | `compound` (multiarticular) o `isolation` (monoarticular) |
| equipment | `barbell`, `dumbbell`, `machine`, `cable`, `bodyweight`, `band`, `kettlebell` u `other` |
| level | `principiante`, `intermedio` o `avanzado` |

Las etiquetas son **obligatorias** y las asigna la IA; el código las valida (R13) y la base rechaza cualquier valor fuera de las listas. Con ellas se cuentan las series por músculo (R3, R20, R24, R25), las indirectas (R5) y el equilibrio entre tirón y empuje (R14).

### routines
Una rutina agrupa las semanas que el usuario va sumando con un mismo objetivo, nivel y estructura de entrenamiento (split). El split elegido queda guardado en `routines.split_type` y se conserva al continuar, salvo que la persona elija otra opción compatible en el asistente.

| Campo | Detalle |
|---|---|
| name | Se arma solo ("Fuerza · desde el 9/10"; si ya existe uno igual, se le suma " 2", " 3") y el usuario lo puede cambiar |
| goal | Obligatorio con la IA y vacío en la rutina manual, igual que `level` (decisión 164). `masa`, `fuerza`, `perder_grasa` o `mantenerme_activo` (desde la migración 0028; antes también `condicion_general`) |
| days_per_week | Días que entrena por semana (1 a 7; con la IA, 3 a 6), elegidos por la persona; se pueden cambiar al continuar (decisión 52) |
| split_type | Estructura: `full_body`, `upper_lower` o `ppl` (decisión 91); nula en rutinas anteriores |
| session_minutes | Dato histórico apagado desde la decisión 90 |
| level | **Obligatorio.** `principiante`, `intermedio` o `avanzado`. Queda fijo mientras sigue la rutina; para subir de nivel se empieza otra |
| created_at | Cuándo se creó, al aceptar la primera semana |

### week_plans
Un plan por semana. Las semanas anteriores se conservan como historial. La semana se cierra **a mano**, con un botón; nunca se genera sola por fecha.

| Campo | Detalle |
|---|---|
| routine_id | **Obligatorio.** La rutina a la que pertenece. El número de semana ("Semana 2") se calcula dentro de cada rutina, por orden de activación |
| week_start | Cuándo el usuario activó la semana. No tiene que ser un lunes: la semana es un ciclo |
| closed_at | Cuándo el usuario la cerró con el botón. Vacío mientras sigue abierta |
| closing_note | Comentario libre y opcional del usuario al cerrar la semana (cómo se sintió). Queda fijo; la IA lo lee al armar la semana siguiente como dato del usuario |
| status | `draft`, `active` o `closed` |
| ai_summary | Resumen de evolución que genera la IA al cerrar la semana |

### plan_days
Días de entrenamiento de una semana. `day_index` va de 1 a 7 y es el **orden** dentro de la semana ("Día 1", "Día 2"...), no un día del calendario. `title` describe el foco del día (por ejemplo, "Pecho y tríceps").

| Campo | Detalle |
|---|---|
| mobility_notes | Texto opcional con la **movilidad y el equilibrio** del día (por ejemplo, "5 a 10 min de movilidad de cadera"). Es una indicación de texto, editable por el usuario; no se registra serie por serie (R26) |

### plan_exercises
Lo **planificado**: qué ejercicio toca hacer en cada día. Las series, repeticiones y pesos no están acá: están en `plan_sets`.

| Campo | Detalle |
|---|---|
| position | Orden dentro del día |
| rest_seconds | **Descanso entre series, en segundos.** Campo propio: la IA lo propone (R8); el usuario no lo edita a mano (decisión 35). Opcional; no puede ser negativo |
| execution_notes | Indicaciones de ejecución propias de esta rutina (ritmo, pausas, técnica), por ejemplo "bajar lento, pausa de 2 segundos arriba". Opcional |
| reason | Explicación de la IA ("¿por qué esto?") |
| edited_by_user | **Sin uso.** Estaba pensado para marcar ediciones manuales del plan, que se descartaron (decisión 35). Puede quitarse en una migración |

### plan_sets
Una fila por **serie planificada**. Permite que cada serie tenga sus propias repeticiones y su propio peso (por ejemplo 10 × 50, 8 × 55, 6 × 60, 4 × 65).

| Campo | Detalle |
|---|---|
| plan_exercise_id | Ejercicio planificado al que pertenece (se borra en cascada) |
| set_number | Número de serie. **Único** dentro de cada ejercicio |
| reps | Repeticiones planificadas. Vacío en cardio |
| duration_minutes | Minutos planificados. Solo en cardio |
| duration_seconds | Segundos planificados. Solo en ejercicios isométricos |
| target_weight_kg | Peso planificado en kilos. Vacío en ejercicios con peso corporal y en cardio |

La base exige que cada serie tenga **una sola medida**: repeticiones, minutos o segundos (nunca dos ni ninguna).

El resumen "4 × 10 con 50 kg" **se calcula** a partir de estas filas, no se guarda: si las series son iguales se muestra así, y si difieren se muestra un rango ("10 a 4 reps · 50 a 65 kg").

### body_measurements

Una medición de cuerpo cargada a mano (decisión 87). El IMC no se guarda: se calcula con la altura del perfil.

| Campo | Detalle |
|---|---|
| user_id | A quién pertenece (borra en cascada) |
| measured_on | El día de la medición; una por usuario y día (`uq_body_measurements_user_day`) |
| weight_kg | Peso, de 30 a 300 |
| body_fat_pct | Grasa corporal en %, opcional, de 2 a 70 |
| week_plan_id | La semana en cuyo cierre se cargó, si fue ahí (queda vacío si se borra la semana) |

`profiles.weight_kg` queda siempre igual al peso de la medición más nueva.

### workout_sessions
Una sesión de entrenamiento realizada.

| Campo | Detalle |
|---|---|
| plan_day_id | Día del plan que se entrenó (opcional) |
| performed_at | Cuándo se empezó |
| finished_at | Cuándo el usuario tocó "Día completado". Vacío mientras la sesión está en curso; volver a dejarlo vacío la reabre |
| started_at | Cuándo tocó "Empezar día" (el modo entrenar la marca al abrirse). Reabrir el día la vacía. La duración medida es `finished_at - started_at` menos `paused_seconds` y se calcula, no se guarda (decisión 82). Reiniciar el día la vacía y borra lo registrado (decisión 121) |
| paused_at | Desde cuándo está detenido el día (vacío si no lo está). Detenido no se registra y el día no cuenta como en curso (decisión 121) |
| paused_seconds | Segundos detenidos acumulados; se restan de la duración medida (decisión 121) |
| warmup_minutes | La entrada en calor hecha, con los minutos que midió su cronómetro; vacío si no se hizo o se salteó. Reiniciar el día la vacía (decisión 122) |
| feeling | `easy`, `good`, `hard` o `pain` |
| notes | Texto libre opcional ("cómo me sentí") |

### set_entries
Lo **real**: cada serie que el usuario hizo.

| Campo | Detalle |
|---|---|
| plan_exercise_id | Ejercicio planificado al que corresponde (opcional) |
| plan_set_id | Serie planificada con la que se compara. Vacío en las series extra que no estaban en el plan |
| exercise_id | Ejercicio realizado |
| set_number | Número de serie |
| reps | Repeticiones realizadas. Vacío en cardio |
| duration_minutes | Minutos realizados. Solo en cardio |
| duration_seconds | Segundos realizados. Solo en ejercicios isométricos |
| weight_kg | Peso en kilos. Vacío en ejercicios con peso corporal y en cardio |

Igual que en `plan_sets`, la base exige una sola medida: repeticiones, minutos o segundos.
| effort | Esfuerzo de 1 a 10 (opcional) |

### exercise_completions
Un ejercicio que el usuario **cerró** con "Marcar como hecho" en una sesión. Mientras exista la fila, el ejercicio queda **bloqueado**: sus series no se editan, marcan ni desmarcan. **Reabrir ejercicio** borra solo esta fila y conserva todo lo registrado; **Deshacer** borra la fila y también las series reales de ese ejercicio.

| Campo | Detalle |
|---|---|
| session_id | Sesión del día (se borra en cascada) |
| plan_exercise_id | Ejercicio planificado que se cerró (se borra en cascada) |
| completed_at | Cuándo se cerró |
| load_feel | Cómo sintió la carga al terminarlo (opcional): `light`, `good`, `heavy` o `very_heavy`. Nula = sin dato (decisión 74) |
| pain | Dolor marcado (opcional): `mild`, `moderate` o `strong`. Nula = sin dato; no existe "sin dolor" (decisión 74) |

Las dos marcas son independientes. **Reabrir ejercicio** y **Deshacer** borran la fila y, con ella, las marcas.

Es **única** por sesión y ejercicio. Marcar todas las series a mano **no** crea esta fila: el ejercicio solo se cierra con el botón del ejercicio.

### plan_proposals
Lo que propone la IA antes de aplicarse.

| Campo | Detalle |
|---|---|
| kind | `generate`, `adjust`, `week_close` o `repeat_exercise` |
| request_text | Pedido del usuario, si lo hubo ("no tengo esa máquina") |
| proposed_changes | JSON con los cambios, validado con Pydantic. En `generate` tiene dos claves: `routine` (la semana completa: días, ejercicios, series) y `warnings` (lista de `{rule, message}` con los avisos del código: volumen, duración) |
| status | `pending`, `accepted` o `discarded` |
| resolved_at | Cuándo el usuario aceptó o descartó |

### ai_calls
Una fila por cada llamada a la IA (Gemini o Cloudflare, decisión 139; `model` dice cuál). Los topes diario y por minuto se calculan contando estas filas. `user_id` es opcional: al borrar una cuenta las filas quedan sin dueño (migración 0025) y no se borran nunca.

### catalog_embeddings
El vector de cada ejercicio del catálogo (`backend/app/ai/exercises.json`), para recuperarlo por similitud (RAG, decisión 58). Es un dato **derivado**: se puede borrar y volver a generar con `python -m app.scripts.index_catalog`.

| Campo | Detalle |
|---|---|
| catalog_id | **Clave.** El `id` del ejercicio en el catálogo (texto, no es un `exercises.id`) |
| text_hash | Resumen del texto con el que se calculó el vector: detecta qué ejercicios hay que reindexar |
| model | El modelo de embeddings (`gemini-embedding-001`) |
| embedding | `vector(768)` de pgvector en PostgreSQL (una lista JSON en los tests con SQLite) |
| created_at | Cuándo se calculó |

### query_embeddings
El vector de la consulta del RAG para cada objetivo y nivel (decisión 139). La consulta sale solo del objetivo y el nivel, así que hay 12 filas; las calcula `python -m app.scripts.index_catalog` con el mismo modelo que el catálogo y `retrieve.py` solo las lee. Dato **derivado**.

| Campo | Detalle |
|---|---|
| goal, level | **Clave.** Los valores de los enumerados, como texto |
| text_hash | Resumen del texto de la consulta: si cambia, se recalcula |
| model | El modelo de embeddings (tiene que ser el mismo que el del catálogo) |
| embedding | `vector(768)` de pgvector (una lista JSON en los tests) |
| created_at | Cuándo se calculó |

En `ai_calls`, una llamada de embeddings ocupa **una fila por texto** (Google cuenta cada texto de un lote como un pedido), con `kind = embed`.

## Decisiones de diseño

1. **Los ejercicios salen de un catálogo** (decisión 58). La IA elige de la lista que recupera `retrieve.py` y el código rechaza lo que no esté. Al guardar un plan se busca el ejercicio por `name_normalized`; si no existe, se crea. Así "Press banca" y "press de banca" son el mismo ejercicio y el historial queda comparable.
2. **Planificado y real van separados.** `plan_exercises` guarda lo que toca y `set_entries` lo que se hizo. Esa diferencia es la base del análisis semanal.
3. **La IA propone y el usuario decide.** Los cambios se guardan primero en `plan_proposals` con estado `pending` y solo se escriben en `week_plans` cuando el usuario acepta.
4. **`ai_calls` no se borra.** Igual que el tope diario de Gemini, depende de contar filas; borrarlas permitiría saltearse el límite. Por eso no hay endpoint para eliminarlas, y borrar un usuario las deja sin dueño en vez de arrastrarlas.
5. **Historial de semanas.** Cada semana es un `week_plan` propio con su estado; al cerrarla pasa a `closed` y se conserva.
6. **El plan no se edita a mano.** Antes `edited_by_user` iba a evitar que la IA pisara ediciones del usuario; como el plan solo lo cambia la IA (decisión 35), la columna quedó sin uso. Lo que el usuario edita es lo realizado (`set_entries`).
7. **La semana es un ciclo que el usuario cierra.** `closed_at` queda vacío hasta que el usuario toca "Cerrar semana". Se puede cerrar con días sin hacer: esos días se cuentan como no hechos y viajan a la IA como información.
8. **Los días se llaman Día 1, Día 2.** `day_index` es un orden, no un día de la semana, así que la semana se puede correr sin que nada se rompa.
9. **La sesión se cierra con un botón.** `finished_at` distingue una sesión en curso de una terminada, y permite reabrirla. Los datos se guardan a medida que se cargan, no recién al terminar.
10. **Las series se guardan una por una.** `plan_sets` tiene una fila por serie planificada, así cada serie puede tener sus propias repeticiones y su propio peso, y se compara serie por serie con lo realizado (`set_entries.plan_set_id`). Con una sola fuente de verdad no hay dos lugares que puedan contradecirse.
11. **Las indicaciones de ejecución son de la rutina.** `execution_notes` vive en el ejercicio planificado, no en el ejercicio general: el usuario la escribe o la edita, y la IA puede proponerla.
12. **El cardio es un ejercicio con duración.** No hay una tabla aparte: un ejercicio de cardio es un `exercises` con `kind = cardio` y sus series se miden en `duration_minutes`. Así entra en el mismo flujo (tilde, "Día completado", planificado frente a real). La intensidad (ritmo moderado, "que puedas hablar") va en `execution_notes`.
13. **Una serie se mide en repeticiones o en minutos.** Una restricción de la base lo garantiza. Además, `set_entries.weight_kg` pasó a ser opcional, lo que también permite registrar ejercicios con peso corporal.
14. **Los días los define la rutina, no el perfil.** Por eso `profiles` ya no tiene `days_per_week`: cuántos días entrena una persona se calcula contando los `plan_days` de su semana activa.
15. **La duración de la sesión tampoco está en el perfil.** La IA la decide; R34 estima e informa el tiempo. `routines.session_minutes` queda guardado por compatibilidad con decisiones previas, pero el asistente no lo pide (decisión 90).
16. **El descanso es un campo propio y editable.** `plan_exercises.rest_seconds` guarda el descanso entre series de cada ejercicio. La IA lo propone según el tipo de ejercicio y el usuario lo cambia. Con ese dato el código podrá estimar cuánto dura una sesión.
17. **La movilidad y el equilibrio son un texto del día.** `plan_days.mobility_notes` es un texto libre, sin series ni tilde. Es lo más simple y se puede pasar a un tipo de ejercicio más adelante si hace falta registrarlos.
18. **Las etiquetas del ejercicio son obligatorias y cerradas.** Región, dirección, músculo primario, mecánica, equipamiento y nivel no admiten valores libres, y los ejercicios de cardio o de cuerpo entero usan `full_body`. Así el código puede contar series por músculo sin depender de texto libre.
19. **Los isométricos son un tipo de ejercicio con su propio valor de tiempo.** `exercises.kind = isometric` y `duration_seconds` en las series, en segundos porque una plancha dura 30 a 60 segundos. Siguen el mismo patrón que el cardio (que va en minutos). Cuentan como fuerza para los días y el volumen, y llevan las etiquetas R13 como la fuerza (la plancha: región `core`, músculo `core`), no `full_body`.
20. **Cerrar un ejercicio es un estado propio, no se deduce de las series.** Si "hecho" se calculara como "todas las series tienen algo registrado", marcar la última serie a mano bloquearía el ejercicio sin que el usuario lo decidiera, y corregir un error obligaría a borrar. Por eso hay una tabla aparte (`exercise_completions`) y un botón para reabrir que no borra nada.
21. **El nivel y el objetivo son de la rutina, no del perfil.** Cambian de una rutina a otra (fuerza hoy, mantenimiento después), así que se eligen al empezar cada una y se guardan en `routines`. Las semanas siguientes de la rutina los heredan. La rutina se crea recién al aceptar la propuesta, en la misma transacción que la semana, para que descartarla no deje nada.
22. **El equipamiento no se guarda.** Se da por hecho un gimnasio completo y el prompt lo dice siempre; se quitó `profiles.equipment`.
