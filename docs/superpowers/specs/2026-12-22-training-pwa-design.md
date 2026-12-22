# Magnesia: diseño de la app de entrenamiento

Nombre provisional: falta comprobar si ya lo usa otra app. Las decisiones marcadas con **[propuesta]** las ha tomado quien construye y se pueden corregir.

## 1. Intención

App web instalable (PWA) para registrar pesas, carrera y hábitos. La usa una sola persona: en un iPhone, con una mano, entre series y quizá sin cobertura; y en un PC con Windows, para consultar el historial y editar la rutina. También es una pieza de portfolio orientada a ciberseguridad y un proyecto para aprender.

**Éxito:** registrar una serie sin cambios cuesta un toque, no se pierde ni se duplica ningún dato, y la app se usa de verdad en el gimnasio al acabar la fase 3.

**No objetivos:** app nativa, app de reloj, GPS, varios usuarios, dieta (vendrá después; ni tablas ni pantallas ahora).

**Prohibido:** peso corporal, calorías, IMC, publicidad, funciones sociales, IA integrada, rachas que se rompen, mensajes de culpa o castigo.

## 2. Restricciones

- Interfaz en español. Código, variables y commits en inglés.
- Fechas de negocio en Europe/Madrid; las semanas van de lunes a domingo.
- iOS 18.4 o posterior, necesario para Screen Wake Lock en apps instaladas.
- No se supone sonido con pantalla bloqueada, en silencio o en segundo plano. No se depende de la vibración. Se prueba en el dispositivo.
- Planes gratuitos: Supabase (500 MB, 5 GB de tráfico, 2 proyectos activos, sin copias, pausa tras unos 7 días de poca actividad) y Vercel Hobby. La app sigue funcionando en local si Supabase está pausado.
- Repositorio público: sin secretos, tokens ni datos personales, tampoco en el historial de git.
- Antes de usar una librería o una API de iOS se comprueba su documentación oficial actual.

## 3. Enfoques

| Enfoque | A favor | En contra |
|---|---|---|
| **Next.js + Supabase + IndexedDB (elegido)** | Un lenguaje, endpoint de pasos incluido, útil para aprender | El modo sin conexión exige más cuidado |
| Vite (SPA) + Supabase | Más simple sin conexión | Endpoint aparte, menos aprendizaje buscado |
| Next.js solo en línea | El más sencillo | Falla justo en el gimnasio |

## 4. Arquitectura

- **Interfaz:** Next.js, TypeScript y Tailwind. Las pantallas de uso diario leen y escriben siempre en IndexedDB, nunca directamente en la red.
- **Lógica pura:** progresión, bajada de rendimiento, orden de sesiones, temporizadores y fechas viven en módulos sin React ni red, con pruebas propias.
- **Datos:** una interfaz de repositorio con dos implementaciones, real y demo.
- **Sincronización:** cada cambio se guarda en local junto con una entrada en una cola de salida, en la misma transacción. Se envía al recuperar conexión, al abrir la app y tras cada cambio.
  - El cliente genera los UUID y el envío es un upsert: repetirlo no duplica.
  - Las filas únicas por naturaleza (hábitos y pasos de un día, serie N de un ejercicio de sesión) usan un UUID calculado a partir de su clave. Dos dispositivos sin conexión generan el mismo `id` y no chocan. **[propuesta]**
  - Se envían solo los campos cambiados. Si dos dispositivos cambian el mismo campo, gana el cambio más reciente según el reloj del dispositivo; el servidor rechaza fechas futuras. **[propuesta]**
  - Los borrados se marcan con `deleted_at` para que lleguen al otro dispositivo.
  - Un indicador discreto muestra si quedan cambios por enviar.
- **Service worker:** guarda la carcasa de la app para abrirla sin red. Una actualización nunca recarga la app a mitad de sesión.

## 5. Acceso

- Correo y contraseña. Registro público cerrado; la cuenta se crea a mano en Supabase.
- Con una sesión previa, la app se abre sin red aunque el token haya caducado; sincroniza cuando pueda renovarlo.
- Cerrar sesión borra los datos locales y avisa antes si hay cambios sin enviar. **[propuesta]**

## 6. Modelo de datos

Todas las tablas tienen `id`, `user_id`, `created_at`, `updated_at` y, si se sincronizan, `deleted_at`. RLS en todas: solo el dueño lee y escribe.

| Tabla | Contenido |
|---|---|
| `settings` | Inicio de rutina y de carrera, tema |
| `step_goals` | Objetivo de pasos y fecha desde la que rige |
| `exercises` | Nombre, técnica, medida (repeticiones o segundos), carga (peso, ayuda o ninguna), incremento |
| `workouts` | Torso A, Pierna A, Torso B, Pierna B; orden y día previsto |
| `workout_slots` | Ejercicio, posición, pareja alternada, series, series en adaptación, rango, descanso mínimo y máximo, reserva mínima |
| `slot_alternatives` | Una o varias alternativas por hueco |
| `training_sessions` | Sesión, fecha prevista y real, estado, inicio, fin, si es adaptación o descarga |
| `session_exercises` | Ejercicio elegido, si se saltó y copia de lo previsto |
| `set_logs` | Número de serie, carga, repeticiones o segundos, hora. Única por ejercicio de sesión y número |
| `deload_weeks` | Propuesta, decisión y sesiones que abarca |
| `run_stages` | Semana, correr, andar, rondas |
| `run_sessions` | Semana del plan, fecha, rondas completadas, final anticipado, dolor |
| `habit_days` | Una fila por fecha: creatina, picoteo, comidas fuera |
| `step_days` | Una fila por fecha: pasos y origen (manual o Atajo) |
| `step_tokens` | Hash, creación, último uso, revocación. No se sincroniza ni se exporta |
| `rate_limits` | Intentos del endpoint. En un esquema privado, sin acceso desde el cliente |

La rutina inicial es una semilla genérica, editable, que se carga en la cuenta al empezar. Fechas, objetivos y registros solo están en la base de datos. Cada variante de un ejercicio (por ejemplo, curl femoral tumbado y sentado) es un ejercicio distinto con su historial.

## 7. Pesas

**Orden.** Días de pesas: lunes, martes, jueves y viernes. Carrera: miércoles y domingo. Cola circular: Torso A, Pierna A, Torso B, Pierna B. Cada día de pesas toca la siguiente de la cola, así que tras un fallo cada sesión puede caer en otro día de la semana. La posición se deduce de las sesiones hechas: nada se marca como fallado automáticamente, y tras varios fallos o una semana libre se sigue donde se quedó. Una sesión fallada se puede pasar al sábado o al domingo; si no se recupera, es la siguiente y las demás se desplazan. Si las pesas van al domingo, la carrera de ese día se propone para el sábado. **[propuesta]**

**Adaptación.** Semana 1: las cuatro primeras sesiones, 2 series (1 en brazos), unas 4 repeticiones en reserva. Semana 2: las cuatro siguientes, mismas series, unas 3. Después, series de la tabla y reserva de 1-3; en press banca con barra, 2 como mínimo. La reserva solo se muestra.

**Registrar.**
- Los campos salen rellenos con la misma serie de la última vez: mismo ejercicio y tipo de sesión; si no hay, cualquier otra sesión con ese ejercicio.
- Sin historial, las repeticiones salen en el mínimo del rango y el peso se escribe una vez. **[propuesta]**
- Un toque registra la serie y arranca el descanso en el mínimo del rango, con ajuste de 15 en 15 segundos. **[propuesta]**
- En parejas alternadas se descansa tras cada serie y la app pasa al otro ejercicio. **[propuesta]**
- La carga se apunta por mancuerna; en barra, incluida la barra; en máquinas, lo que marque la máquina. **[propuesta]**
- En la plancha se escriben los segundos igual que las repeticiones; no hay cronómetro. **[propuesta]**
- Se puede corregir una serie, saltar un ejercicio, cambiarlo por una alternativa y terminar antes. Las series ya hechas del ejercicio original se conservan.
- Al reabrir la app se vuelve al mismo punto, incluido el descanso.
- Se puede registrar una sesión de pesas pasada eligiendo su fecha y su tipo, sin temporizador. Cuenta para el historial, la cola y la adaptación según su fecha.
- Terminar antes cuenta como sesión hecha y la cola avanza. Una sesión sin series se descarta y no avanza. **[propuesta]**

**Subir carga.** Si todas las series de la tabla llegan al máximo del rango, la próxima vez aparece una sugerencia con el incremento del ejercicio. Los campos conservan lo último y un toque aplica la sugerencia. En carga de tipo ayuda, sugiere bajarla, sin pasar de cero. Sin carga (plancha), solo informa de que se alcanzó el máximo. No se sugiere en adaptación ni en descarga.

**Rendir peor.** Se compara cada sesión con la anterior del mismo tipo, solo en ejercicios iguales con el mismo número de series.
- Es peor: misma carga y al menos 2 repeticiones totales menos (10 segundos en plancha), o carga menor sin más repeticiones totales. Con ayuda, el sentido de la carga se invierte.
- No cuenta si la carga subió.
- Con cargas distintas entre series, se compara la carga media. **[propuesta]**
- Si hay 3 o más ejercicios peores en dos sesiones de pesas seguidas, de cualquier tipo, se propone descarga.
- Se excluyen adaptación, descarga y sesiones incompletas. Incompleta es la que se terminó antes; saltar o cambiar un ejercicio solo excluye ese ejercicio. **[propuesta]**
- Las sesiones excluidas se ignoran: se compara con la última válida del mismo tipo y no rompen ni alargan la racha de dos. **[propuesta]**
- La descarga dura las cuatro sesiones siguientes: 3 series pasan a 2 y 2 pasan a 1. Si se rechaza, esas mismas sesiones no vuelven a provocar el aviso. **[propuesta]**

## 8. Carrera

- 5 minutos andando rápido y después los intervalos del plan. Cuenta atrás grande, ronda, siguiente tramo y sonidos distintos para correr y andar.
- Se puede pausar, terminar antes, repetir semana y marcar dolor.
- Se propone avanzar tras dos sesiones completas y sin dolor de esa semana. Si hubo dolor o final anticipado, se propone repetir. Nunca se salta de semana.
- Semana 9 en adelante: 25 minutos seguidos, editable hasta 30. **[propuesta]**
- La carrera del miércoles se puede pasar al sábado si ese día no se recuperan pesas.

## 9. Hábitos y pasos

- Creatina y picoteo: sí o no; sin respuesta es un estado válido. Comidas fuera: contador que se suma por semana. Tono neutro.
- Objetivo de pasos inicial de 5.000, editable; sube 1.000 cada dos semanas hasta 8.000. Sube por calendario desde la fecha elegida al activar los hábitos, se cumpla o no; editarlo a mano reinicia las dos semanas. **[propuesta]**
- `POST /api/steps` con token propio en la cabecera, fecha y pasos. Un envío repetido actualiza el día.
- El token es aleatorio, se muestra una vez, se guarda como hash, se puede revocar y solo sirve para escribir pasos.
- Validación, límite de intentos y escritura ocurren en una función de base de datos con ese único permiso. Así el servidor web no necesita la clave de administrador y llamar a la función directamente no evita los límites.
- Un valor escrito a mano prevalece ese día sobre el Atajo hasta que se quite. **[propuesta]**

## 10. Historial y datos

- Lista de sesiones y gráfico por ejercicio: carga máxima y repeticiones totales por sesión; en ejercicios sin carga, solo repeticiones o segundos. **[propuesta]**
- Exportación JSON con número de versión, desde la fase 3. No incluye tokens.
- Importación en la fase 4: se valida entera antes de escribir, muestra un resumen y combina por `id`, ganando la fila más reciente. **[propuesta]**

## 11. Pantallas

Hoy, Sesión de pesas, Carrera, Historial, Rutina, Ajustes y Entrar. En móvil, las acciones principales quedan al alcance del pulgar. Rutina e Historial aprovechan el ancho del PC.

## 12. Dirección visual: Magnesia

| Uso | Claro | Oscuro |
|---|---|---|
| Fondo | `#EAE5EF` | `#2B1A33` |
| Panel | `#FBFAFC` | `#402B4B` |
| Texto | `#2E1B36` | `#F3EFF6` |
| Acción | `#5A2A6B` | `#EFE6F4` |
| Texto sobre acción | `#FFFFFF` | `#2B1A33` |
| Trazo pendiente | `#C3B5CB` | `#6B5277` |

- Tipografía Bricolage Grotesque, servida desde la propia app, con cifras de ancho fijo.
- Detalle característico: las series se cuentan con trazos de tiza. Cada serie hecha es un trazo grueso; las pendientes, finos.
- El descanso se lee con un número grande; los trazos nunca son la única señal.
- Botones de 52 px o más en la sesión, el principal de 60 px. Contraste AA comprobado. Tema del sistema por defecto, con cambio manual. Respeta la reducción de movimiento.

## 13. Límites de iPhone

- Los temporizadores guardan inicio y fin; lo que queda se calcula siempre con la hora actual.
- La pantalla se mantiene encendida durante la sesión y se vuelve a pedir al regresar a la app.
- El sonido se habilita con el toque de empezar. Se documenta lo que ocurra en silencio, bloqueado y en segundo plano.

## 14. Seguridad

| Amenaza | Defensa |
|---|---|
| Leer datos de otra cuenta | RLS en todas las tablas y pruebas con dos usuarios |
| Registro de terceros | Registro cerrado y prueba que lo confirma |
| Robo del token de pasos | Solo escribe pasos, hash, revocación, límite de intentos |
| Entradas manipuladas | Validación en servidor y restricciones en la base de datos |
| Secretos en el repositorio | Variables de entorno, ejemplo sin valores y análisis de secretos |
| Demo que alcance datos reales | Proyecto de Vercel aparte, sin claves de Supabase y con conexiones externas bloqueadas por CSP |
| Script malicioso en la página | CSP estricta, sin scripts de terceros |
| iPhone o PC desbloqueado en manos ajenas | Riesgo aceptado; cerrar sesión borra los datos locales |

## 15. Pruebas y fases

Cada fase termina con pruebas de la lógica importante, compilación sin errores y una lista corta para el iPhone. No se empieza la siguiente sin confirmación.

1. Preguntas, diseño y dirección visual.
2. Proyecto base, acceso, RLS, despliegue e instalación.
3. Pesas con adaptación, cambio por alternativa, salto de ejercicio, descanso, registro de sesiones pasadas, uso sin conexión y exportación. Ya utilizable en el gimnasio.
4. Sugerencias de carga, descarga, historial, editor de rutina e importación.
5. Carrera.
6. Hábitos y Atajo.
7. Demo, revisión de seguridad y README.
8. Opcional: avisos en el Apple Watch, solo si llegan con puntualidad.

## 16. A decidir por quien construye

Librerías concretas de IndexedDB, service worker, validación, gráficos y pruebas; estructura de carpetas; detalles de animación. Siempre con versiones comprobadas y las mínimas dependencias.

## 17. Decisiones confirmadas tras la revisión

- La rutina y el plan de carrera del anexo se pueden publicar en el repositorio, sin nombre, fechas ni registros. Sirven también para la demo.
- La fase 3 permite registrar sesiones pasadas.

## Anexo: datos iniciales

En adaptación, 2 series por ejercicio; 1 en los marcados con (b). Los huecos con el mismo número y letra se alternan. Las opciones separadas por "/" son alternativas distintas, cada una con su historial. Incrementos provisionales: 2,5 kg en barra, máquina y polea; 2 kg por mancuerna. **[propuesta]**

### Torso A
| Hueco | Ejercicio | Series × reps | Descanso | Técnica | Alternativas |
|---|---|---|---|---|---|
| 1 | Press banca con barra | 3 × 6-10 | 120-180 s | Omóplatos juntos y pies firmes. Barra a la parte baja del pecho. Usar topes de seguridad | Press plano con mancuernas |
| 2 | Remo con pecho apoyado | 3 × 8-12 | 120 s | Codos atrás sin despegar el pecho | Remo en máquina / Remo con mancuerna |
| 3 | Press de hombro con mancuernas | 2 × 8-12 | 120 s | Respaldo casi vertical, sin arquear la zona lumbar | Máquina de hombro |
| 4 | Jalón al pecho | 3 × 8-12 | 120 s | Barra a la parte alta del pecho, sin balanceo | Dominada asistida |
| 5 | Elevaciones laterales | 3 × 12-20 | 60-90 s | Hasta la altura del hombro, codos algo flexionados | Laterales en polea / Laterales en máquina |
| 6a (b) | Curl de bíceps | 2 × 10-15 | 60-90 s | Codos quietos | Curl con mancuernas |
| 6b (b) | Tríceps en polea | 2 × 10-15 | 60-90 s | Codos quietos | Tríceps con mancuernas |

### Pierna A
| Hueco | Ejercicio | Series × reps | Descanso | Técnica | Alternativas |
|---|---|---|---|---|---|
| 1 | Sentadilla hack | 3 × 6-10 | 120-180 s | Bajar con talones y zona lumbar apoyados | Sentadilla en multipower / Sentadilla con barra / Sentadilla goblet |
| 2 | Peso muerto rumano | 3 × 8-12 | 120 s | Cadera atrás y espalda recta | Peso muerto rumano con mancuernas |
| 3 | Curl femoral, versión A | 3 × 10-15 | 90 s | Cadera pegada al asiento o banco | Con fitball / Con deslizante |
| 4 | Extensión de cuádriceps | 2 × 10-15 | 60-90 s | Extender del todo y bajar controlando | Zancadas |
| 5 | Gemelo | 3 × 10-15 | 60 s | Estirar abajo un segundo y subir del todo | De pie con mancuerna en un escalón |
| 6 | Crunch en polea | 2 × 10-15 | 60 s | Enrollar la espalda, sin tirar con los brazos | Crunch en máquina / Crunch en el suelo |

### Torso B
| Hueco | Ejercicio | Series × reps | Descanso | Técnica | Alternativas |
|---|---|---|---|---|---|
| 1 | Jalón con agarre neutro | 3 × 6-10 | 120 s | Codos hacia las costillas, pecho alto | Dominada asistida |
| 2 | Press inclinado con mancuernas | 3 × 8-12 | 120 s | Banco a unos 30 grados | Máquina inclinada |
| 3 | Remo en polea baja | 3 × 8-12 | 120 s | Torso quieto; tirar con los codos | Remo en máquina |
| 4 | Contractora de pecho | 3 × 10-15 | 90 s | Codos algo flexionados y hombros abajo | Cruces en polea |
| 5a | Elevaciones laterales | 2 × 12-20 | 60-90 s | Poco peso y sin impulso | Laterales en polea |
| 5b | Pájaros | 2 × 12-20 | 60-90 s | Poco peso y sin impulso | Face pull |
| 6a (b) | Curl martillo | 2 × 10-15 | 60-90 s | Codos fijos | Curl martillo en polea |
| 6b (b) | Tríceps sobre la cabeza | 2 × 10-15 | 60-90 s | Codos fijos | Tríceps sobre la cabeza en polea |

### Pierna B
| Hueco | Ejercicio | Series × reps | Descanso | Técnica | Alternativas |
|---|---|---|---|---|---|
| 1 | Prensa | 3 × 8-12 | 120-180 s | Sin despegar la pelvis ni bloquear de golpe las rodillas | Sentadilla búlgara |
| 2 | Hip thrust | 3 × 8-12 | 120 s | Barbilla abajo y glúteo apretado, sin arquear la espalda | Máquina de glúteo |
| 3 | Curl femoral, versión B | 3 × 10-15 | 90 s | Mejor una versión distinta a la de Pierna A | Curl femoral, versión A |
| 4 | Extensión de cuádriceps | 2 × 10-15 | 60-90 s | Extender del todo y bajar controlando | Sentadilla goblet |
| 5 | Gemelo | 3 × 10-15 | 60 s | Estirar abajo un segundo y subir del todo | De pie con mancuerna en un escalón |
| 6 | Plancha | 2 × 30-60 s | 60 s | Glúteo y abdomen apretados | Crunch en polea |

La dominada asistida usa carga de tipo ayuda. Plancha, fitball, deslizante y crunch en el suelo no llevan carga. Al cambiar la plancha por crunch en polea, el rango pasa a 10-15 repeticiones; por eso `slot_alternatives` admite un rango propio.

### Carrera
| Semana | Correr / andar | Rondas |
|---|---|---|
| 1 | 1:30 / 1:30 | 6 |
| 2 | 1:30 / 1:30 | 8 |
| 3-4 | 3:00 / 2:00 | 5 |
| 5-6 | 5:00 / 1:00 | 4 |
| 7-8 | 12:00 / 1:00 | 2 |
| 9 en adelante | 25-30 min seguidos | 1 |
