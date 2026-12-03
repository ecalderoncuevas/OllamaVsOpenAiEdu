# Mesa de debate IA

OpenAI y Mistral debaten sobre una pregunta política, cada una con el perfil que se elija. Al terminar, DeepSeek modera con Ollama y resume los acuerdos, los desacuerdos y una cuestión abierta.

- **Web:** <https://ollama-vs-open-ai-edu.vercel.app>
- **Pruebas de la actividad:** [docs/0613-pruebas.md](docs/0613-pruebas.md)

## Usar la web con tu Ollama

La web usa el Ollama **del equipo desde el que se abre**. Cualquier persona puede usar el suyo, sin claves y sin descargar este proyecto. Estos pasos también están en la web, en **Cómo usar tu Ollama**.

1. Instala [Ollama](https://ollama.com/download) y descarga el modelo (unos 5,2 GB):

   ```text
   ollama pull deepseek-r1:8b
   ```

2. Da permiso a la web. Ollama bloquea por defecto las webs externas, y este permiso solo se puede dar desde cada equipo.

   **Windows (PowerShell).** Cierra Ollama por completo, también desde su icono. Después, ejecuta esto y deja la terminal abierta:

   ```powershell
   $env:OLLAMA_ORIGINS="https://ollama-vs-open-ai-edu.vercel.app"
   ollama serve
   ```

   **macOS (Terminal).** Cierra Ollama por completo, también desde su icono. Después, ejecuta esto y deja la terminal abierta:

   ```bash
   OLLAMA_ORIGINS="https://ollama-vs-open-ai-edu.vercel.app" ollama serve
   ```

   **Linux (Ollama como servicio).** Abre la configuración con `sudo systemctl edit ollama.service`, añade estas líneas y guarda los cambios:

   ```ini
   [Service]
   Environment="OLLAMA_ORIGINS=https://ollama-vs-open-ai-edu.vercel.app"
   ```

   Después, reinicia Ollama:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl restart ollama
   ```

3. Abre la web con Chrome o Edge **en ese mismo equipo** y pulsa **Comprobar mi Ollama**. Si el navegador pide acceso a la red local o a este dispositivo, acéptalo. Esta comprobación no llama a OpenAI ni a Mistral.
4. Cuando salga **Todo listo**, haz un debate. La síntesis aparecerá al terminar.

Si ya permites otras webs en `OLLAMA_ORIGINS`, añade esta separada por una coma. No uses `*`: cualquier web podría usar tu Ollama.

Si has descargado este proyecto y tienes Node.js, puedes sustituir el paso 2 por `npm run ollama`, que ya incluye el permiso. En Linux, para antes el servicio con `sudo systemctl stop ollama`. Puede que tengas que volver a descargar el modelo, porque el servicio guarda los suyos en otra carpeta.

### Si algo falla

| Problema | Qué hacer |
|---|---|
| El puerto 11434 está ocupado | Ollama sigue abierto. Ciérralo por completo y repite el paso 2 |
| La web no puede conectar con Ollama | Comprueba que Ollama está abierto, repite el paso 2 y revisa el permiso de red local del sitio en el navegador |
| Falta el modelo | Ejecuta `ollama pull deepseek-r1:8b` |

### Sin Ollama

OpenAI y Mistral debaten con normalidad. Después, la web conserva sus turnos (también en el Historial), avisa de que no puede conectar con Ollama y permite reintentar la síntesis. Además, un bocadillo amarillo junto al indicador de Ollama de la barra de tareas avisa a los 2 s de abrir la web y cada vez que falla una comprobación; al pulsarlo se abre «Comprobar Ollama».

## Cómo funciona

```text
Navegador -> POST /api/debate (servidor)
               1. Valida la pregunta y los perfiles
               2. OpenAI -> Mistral -> OpenAI -> Mistral
                  Cada modelo responde {"texto", "expresion"}; el servidor
                  valida la expresión y añade "modelo" y "personalidad"
               3. Pide la síntesis a DeepSeek (Ollama)
               4. Devuelve un JSON
```

| | ¿Quién pide la síntesis a DeepSeek? | Respuesta de `/api/debate` |
|---|---|---|
| **En local** | El servidor | 200, con los turnos y la síntesis |
| **En Vercel** | El navegador, al Ollama de quien abre la web | 503 (`stage: "ollama"`, `code: "not_configured"`), con los 4 turnos |

En Vercel, ese 503 es el resultado esperado. Al recibirlo, la página pide la síntesis automáticamente desde el navegador y manda la respuesta de DeepSeek a `POST /api/moderacion`, para que el servidor la valide igual que los turnos de OpenAI y Mistral.

### Avatares y expresiones

Cada modelo tiene un avatar [BoopFace](https://github.com/CX-ArtLab/BoopFace) con el mismo estilo y rasgos propios:

| Modelo | Rol | Color | Cabeza |
|---|---|---|---|
| OpenAI | Debatiente, a la izquierda | Verde `#17694A` (oscuro: `#3FA97C`) | Más cuadrada (40) |
| Mistral | Debatiente, a la derecha | Naranja `#9A440D` (oscuro: `#D8763A`) | Intermedia (70) |
| DeepSeek | ★ Moderadora, arriba y en la conclusión | Azul `#2445A3` (oscuro: `#6F8FEA`) | Redonda (100) |

- **La expresión la elige el modelo.** Los prompts piden `{"texto": "...", "expresion": "..."}` con uno de los 28 valores de `lib/expresiones.ts`. OpenAI y DeepSeek reciben además un esquema JSON con la lista; Mistral, el modo JSON.
- **El servidor la valida.** Si `expresion` falta o no está en el catálogo, se usa `idle` y el texto se conserva. Si el JSON está roto, la respuesta entera es el texto.
- **El navegador la reproduce.** Aunque el debate llega entero, los turnos salen uno a uno como en una conversación (`hooks/useReproduccionDebate.ts`): «OpenAI está escribiendo…», el texto palabra a palabra, una pausa y el siguiente. Justo cuando aparece cada turno se ejecuta `avatar.play(turno.expresion)` en el avatar de ese modelo, y también al volver a él con «Anterior», las flechas ← → o un clic en su burbuja.
- **Siguiente y Anterior.** «Siguiente» (o →, o un clic en el texto) primero termina el texto que se está escribiendo y después pasa al turno siguiente sin esperar. Mientras se leen turnos anteriores, el avance automático se pausa; se reanuda al volver al último. Con la ventana cerrada o minimizada, el debate espera. En una ventana muy estrecha, «Anterior» y «Siguiente» se quedan en ◀ ▶ (los lectores de pantalla siguen oyendo el nombre).
- **Sin animación también se sabe quién habla.** El marco del avatar y la burbuja activa llevan borde y la etiqueta «Turno activo», y el nombre del modelo siempre va escrito. Con «reducir movimiento», los avatares usan `motion="reduce"`, no hay «escribiendo…» ni texto animado y no se avanza solo: se pasa de turno con «Siguiente».
- **Lectores de pantalla.** Cada turno se anuncia una vez y entero: la parte animada va con `aria-hidden` y el texto completo, oculto a la vista.

### Modo prueba

[`/?app=prueba`](http://localhost:3000/?app=prueba) abre el escritorio con la ventana «Modo prueba · 28» delante (la dirección antigua `/prueba` redirige ahí). Es otra copia del mismo componente del debate, con un turno por cada una de las 28 expresiones, repartidos entre los tres avatares, más un turno con la expresión inválida `"feliz"` (se queda en reposo sin perder el texto) y una conclusión de ejemplo. Se ven todos los turnos completos desde el principio, sin «escribiendo…» ni texto animado, con el primero activo. Usa la misma navegación y la misma función de reproducción que un debate real (cada avatar hace su expresión al mostrar su turno), y no necesita claves ni Ollama. Se abre desde el icono del escritorio, el menú Inicio, la ventana Expresiones y el botón de la Bienvenida.

### Historial y Papelera

- **Historial** (estilo Explorador de XP, vista Detalles): cada debate terminado se guarda **en este navegador** (`localStorage`), como máximo 30. Se guarda en cuanto terminan OpenAI y Mistral; si la conclusión de DeepSeek llega después (con el Ollama del equipo), se le añade. Si falla OpenAI o Mistral, no se guarda, y el modo prueba nunca se guarda.
- **Buscar** por pregunta o personalidad, sin importar tildes ni mayúsculas. Teclado: ↑ ↓ para moverse, Intro abre y Supr lo manda a la Papelera.
- **Abrir un debate guardado** (doble clic o Intro) lo muestra en la mesa en **modo lectura**, aunque su ventana estuviera cerrada: todos los turnos completos, sin animación, el primero activo con su expresión, el post-it «HISTORIAL · fecha» y las personalidades de ese debate bloqueadas. Al escribir una pregunta nueva, o con «Nuevo debate», se sale del modo lectura.
- **Papelera:** lo que se elimina del Historial va aquí (máximo 30). Se puede restaurar (doble clic o Intro), eliminar definitivamente (Supr) o vaciarla, siempre con una confirmación XP que empieza en «No».

### Diseño

Un escritorio de la época de Windows XP en el que cada parte de la app es una ventana. La mesa de debate es la principal: la más grande, centrada y delante.

- **Ocho apps:** Mesa de debate IA, Bienvenida, Modo prueba · 28, Cómo usar tu Ollama, Comprobar Ollama, Expresiones, Historial y Papelera. Solo hay una ventana de cada app y las nuevas se abren en cascada, nunca más grandes que la del debate.
- **Nuevo debate** está en el menú Inicio (con confirmación), en la conclusión y, discreto, a la derecha de la barra de turnos de la mesa. Este último no pregunta, porque el debate terminado ya está en el Historial; solo pregunta si aún se está generando.
- **Ventanas** que se mueven arrastrando la barra de título, sin librerías y sin poder perderlas fuera de la pantalla. `_ □ ✕` funcionan y el doble clic en la barra maximiza. Arrastrar nunca es necesario. La activa lleva la barra azul intensa y las demás, apagada.
- **El debate vive fuera de su ventana** (`components/estado-debate.tsx`): cerrarla o minimizarla no lo borra.
- **Barra de tareas** con el botón Inicio verde (con nuestro icono), un botón por ventana y la bandeja (modo claro/oscuro, Ollama y hora), y **menú Inicio** accesible con teclado.
- **Desplegables de personalidad** propios (patrón ARIA *select-only combobox*): color del modelo, descripción de cada personalidad y teclado completo. Fijos durante un debate y en el modo prueba.
- **Cuerpo de las ventanas neumórfico**; el estilo XP va solo en la barra de título y el marco. Los marcos de avatar pasan de columna a fila según el ancho de la ventana (*container query*).
- **Fondo:** paisaje propio del Pirineo de día y de noche (`public/fondo/`), que se desplaza muy despacio y se queda quieto con movimiento reducido.
- **Pantalla estrecha:** una app a pantalla completa cada vez; se cambia desde la barra de tareas, y sin ventanas abiertas los iconos hacen de pantalla de inicio.
- **Cursores retro animados** (`components/cursor/CursorRetro.tsx` y `styles/cursores.css`): flecha con estela, mano con rayos al hacer clic y reloj de arena mientras se espera a los modelos o se comprueba Ollama (`lib/cargando.ts`). Con movimiento reducido son estáticos, en táctil no se pintan y en los campos de texto queda la «I» del sistema. En el menú Inicio se pueden desactivar el rastro y el cursor clásico.
- **Iconos de las apps** estilo Windows XP en `public/icons/` (a 96×96, el doble de 48 para pantallas retina), con el mismo componente `IconoApp` en el escritorio (48 px), el menú Inicio (32), la barra de tareas y las barras de título (16). El de Expresiones es un avatar BoopFace amarillo que guiña al pasar el ratón y hace `love` al pulsarlo; sus ojos no siguen al ratón y no reacciona con movimiento reducido.
- **Tipografía:** [Departure Mono](https://departuremono.com/) en toda la página (`app/fonts/DepartureMono-Regular.otf`, licencia OFL en la misma carpeta): mensajes, datos, barras de título, barra de tareas, menú e iconos. Es nítida a 11 y 22 px. No tiene negrita ni cursiva, así que no se inventan: se destaca con el color y el tamaño.
- **Pregunta** en una franja fina pegada arriba de los mensajes; si no cabe, se corta con «…» y «Ver» la muestra entera. El input se vacía al pulsar «Debatir» (si el servidor falla, la pregunta vuelve al input para reintentar).
- **Texto palabra a palabra** con un pequeño desenfoque que se aclara (`components/BlurText.tsx`, propio, con animación CSS: inspirado en Blur Text de React Bits pero sin la librería `motion`).
- **Post-it** amarillo pálido con la ronda («VS · Ronda 1/2», «Conclusión», «MODO PRUEBA» o «HISTORIAL · fecha») y una pegatina «2000» en el escritorio, siempre detrás de las ventanas.
- **Bocadillo de la bandeja** al estilo XP, apuntando al indicador de Ollama: sale a los 2 s si Ollama no está comprobado y cada vez que una comprobación falla; un clic abre «Comprobar Ollama».

| Archivo | Para qué sirve |
|---|---|
| **Servidor** | |
| `app/api/debate/route.ts` | Valida la petición y devuelve el JSON o el error |
| `lib/server/debate.ts` | Coordina los turnos, los tiempos máximos y el registro |
| `lib/server/openai.ts`, `mistral.ts` y `ollama.ts` | Llamada a cada servicio y sus errores |
| `lib/server/personalities.ts` | Instrucciones de cada perfil, con sus gestos habituales |
| `lib/server/errors.ts` | Errores del debate con su fase y su código HTTP |
| `app/api/moderacion/route.ts` | Valida la síntesis de DeepSeek generada en el navegador |
| **Compartido (servidor y navegador)** | |
| `lib/debate.ts` y `lib/chat.ts` | Tipos del debate (turnos, conclusión, respuesta de la API), rondas y límites |
| `lib/profiles.ts` | Las cuatro personalidades y sus descripciones |
| `lib/expresiones.ts` | Catálogo de las 28 expresiones y validación |
| `lib/moderator.ts` y `lib/ollama.ts` | Síntesis y conexión con Ollama |
| **Navegador: debate** | |
| `components/estado-debate.tsx` | Estado del debate real y su reproducción, fuera de su ventana; guarda en el Historial y abre los debates guardados |
| `hooks/useReproduccionDebate.ts` | Turnos uno a uno («escribiendo…», avance automático, Siguiente, Anterior, Repetir) y modo lectura |
| `components/chat.tsx` | Ventana del debate (y del modo prueba): turnos, navegación y reproducción de expresiones |
| `components/debate/` | Texto de cada turno, «está escribiendo…» y franja de la pregunta |
| `components/BlurText.tsx` | Texto que aparece palabra a palabra |
| `components/avatar.tsx` | Avatar BoopFace de cada modelo |
| `components/selector-personalidad.tsx` | Desplegables de personalidad |
| `lib/debate-ejemplo.ts` | Debate de ejemplo del modo prueba |
| `lib/browser-moderator.ts` | Comprobación de Ollama y síntesis desde el navegador |
| `components/ollama-help.tsx` | Estado de Ollama, pasos y línea de estado |
| **Navegador: Historial** | |
| `lib/historial.ts` y `hooks/useHistorial.ts` | Historial y Papelera en `localStorage`: guardar, eliminar, restaurar, vaciar y abrir en la mesa |
| `components/historial/` | Ventanas Historial y Papelera, su tabla y la confirmación XP |
| **Navegador: escritorio** | |
| `components/escritorio.tsx` | Escritorio: barra de tareas, menú Inicio, iconos, pegatina y diálogo «Nuevo debate» |
| `lib/ventanas.ts` | Apps y estado de las ventanas: abrir, cerrar, enfocar, minimizar, maximizar y mover |
| `components/ventana.tsx` | Ventana movible estilo XP, avisos y diálogos |
| `components/contexto-escritorio.tsx` | Lo que comparten las ventanas y la barra de tareas |
| `components/apps.tsx` | Bienvenida, Cómo usar tu Ollama, Comprobar Ollama y Expresiones |
| `components/escritorio/BocadilloBandeja.tsx` | Bocadillo de aviso de Ollama en la bandeja |
| `lib/iconos.ts` y `components/iconos/` | Icono de cada app, el avatar-icono de Expresiones y los iconos pixelados del tema |
| `components/fondo/Fondo.tsx` | Paisaje del Pirineo de día y de noche |
| `components/cursor/`, `styles/cursores.css`, `hooks/usePreferenciasCursor.ts` y `lib/cargando.ts` | Cursores retro, sus opciones del menú Inicio y el reloj de arena |
| `components/theme-provider.tsx` | Modo claro y oscuro |
| `types/boopface.d.ts` | Tipos de la etiqueta `<boop-face>` |
| **Recursos** | |
| `app/fonts/` | Departure Mono y su licencia |
| `public/icons/`, `public/cursores/` y `public/fondo/` | Iconos, cursores y paisajes |
| **Scripts** | |
| `scripts/ollama.mjs` | Arranca Ollama con permiso para la web |
| `scripts/probar.mjs` | Pruebas de la API |

## La API

`POST /api/debate`

```json
{
  "question": "¿Debería el Estado limitar el precio de los alquileres?",
  "profiles": { "openai": "progresista", "mistral": "conservadora" }
}
```

- **Pregunta:** es obligatoria y admite hasta 500 caracteres.
- **Perfiles:** `conservadora`, `liberal`, `progresista` y `ecologista`.

**Respuesta correcta (200).** Hay 4 turnos, y la síntesis va aparte, en `moderation`. El modelo genera `texto` y `expresion`; el servidor añade `modelo`, `personalidad` y `ronda`:

```json
{
  "requestId": "782c21c8",
  "question": "...",
  "profiles": { "openai": "progresista", "mistral": "conservadora" },
  "turns": [
    {
      "modelo": "openai",
      "personalidad": "progresista",
      "texto": "...",
      "expresion": "wary",
      "ronda": 1
    }
  ],
  "moderation": {
    "modelo": "deepseek",
    "personalidad": "moderadora",
    "texto": "...",
    "expresion": "ponder",
    "agreements": ["..."],
    "disagreements": ["..."],
    "openQuestion": "..."
  }
}
```

**Error.** `stage` indica qué parte ha fallado: `validation`, `openai`, `mistral`, `ollama` o `server`. `turns` conserva las intervenciones ya terminadas:

```json
{
  "requestId": "4a69ec02",
  "error": {
    "stage": "ollama",
    "code": "unavailable",
    "message": "No se pudo conectar con Ollama."
  },
  "turns": [],
  "moderation": null
}
```

| Estado | Cuándo ocurre |
|---|---|
| 400 | La petición no es válida; no se llama a ningún modelo |
| 500 | Error inesperado del servidor |
| 502 | Un servicio rechaza la clave o el modelo, o devuelve un error o una respuesta no válida |
| 503 | Falta una clave, no se puede conectar con un servicio, se ha alcanzado su límite de uso o la app está en Vercel y el servidor no puede usar Ollama |
| 504 | Se supera el tiempo máximo: 30 s por turno y 150 s para DeepSeek |

`POST /api/moderacion` recibe `{"content": "<respuesta de DeepSeek en bruto>"}` y devuelve `{"moderation": {...}}` ya validada, o un error 400 o 502. Para comprobar que una expresión inválida acaba en reposo sin perder el texto, ejecuta `node scripts/probar.mjs expresion-invalida`.

## Ejecutar el proyecto en local

Aquí el servidor hace todo el proceso, incluida la llamada a DeepSeek. Necesitas Node.js 22 o posterior, Ollama con `deepseek-r1:8b` y tus propias claves de OpenAI y Mistral.

1. Ejecuta `npm install`.
2. Copia `.env.example` como `.env.local` y añade las dos claves.
3. Abre Ollama. Si también quieres usar la web publicada, ciérralo y ejecuta `npm run ollama` en una terminal que debes dejar abierta. Ese comando usa `D:\Ollama` si existe; si no, usa la instalación normal. En el ordenador de clase, usa siempre `npm run ollama`, porque sus modelos están en `D:\Ollama\Models`.
4. En otra terminal, ejecuta `npm run dev` y abre <http://localhost:3000>.

## Publicar en Vercel

**Por qué el servidor no puede usar Ollama:** `/api/debate` se ejecuta en los servidores de Vercel. Para ese código, `localhost` es el propio servidor de Vercel, no el equipo de quien abre la web. El navegador sí se ejecuta en ese equipo, así que puede llamar a su Ollama.

1. Importa el repositorio de GitHub en Vercel.
2. En **Settings > Environment Variables**, añade:

   | Variable | Valor | ¿Es obligatoria? |
   |---|---|---|
   | `OPENAI_API_KEY` | Tu clave de OpenAI | Sí |
   | `MISTRAL_API_KEY` | Tu clave de Mistral | Sí |
   | `NEXT_PUBLIC_OLLAMA_URL` | `http://localhost:11434` | No, es el valor por defecto |
   | `NEXT_PUBLIC_OLLAMA_MODEL` | `deepseek-r1:8b` | No, es el valor por defecto. Debe ser de la familia `deepseek-r1` |

   No pongas `NEXT_PUBLIC_` en los nombres de las claves: quedarían visibles en el navegador.

3. Despliega la app. Si cambias alguna variable, vuelve a desplegarla.

Si cambia el dominio, actualiza `WEB_URL` en `scripts/ollama.mjs` y las direcciones de este README. Los pasos de la web se actualizan solos. Cada persona tendrá que dar permiso al dominio nuevo en su Ollama.

### Comprobar el CORS con curl

En PowerShell:

```powershell
curl.exe -i -X OPTIONS http://localhost:11434/api/generate -H "Origin: https://ollama-vs-open-ai-edu.vercel.app" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
```

En macOS o Linux, usa `curl` en lugar de `curl.exe`. Debe responder `204` e incluir `Access-Control-Allow-Origin` con la dirección de la web. Si responde `403`, Ollama no permite esa web.

## Limitaciones

- **Historial:** se guarda solo en el navegador de cada persona. No se comparte entre equipos ni navegadores y se borra si se borran los datos del sitio.
- **Quién puede usarla:** cualquiera puede ver el debate. Para obtener la síntesis, cada persona necesita Ollama, el modelo y el permiso para la web en su equipo. En un móvil, `localhost` es el propio móvil, no el ordenador.
- **Navegadores:** se recomienda Chrome o Edge. Chrome puede [pedir permiso](https://developer.chrome.com/blog/local-network-access) para acceder al equipo. Firefox no se ha probado, y Safari suele bloquear las llamadas desde una web HTTPS a `http://localhost`.
- **Qué se ve en el navegador:** el debate, la dirección de Ollama, el modelo y las instrucciones de la moderadora. Las claves de OpenAI y Mistral y las instrucciones de los perfiles se quedan en el servidor.
- **Si todo el mundo tuviera que usar el mismo Ollama:** habría que alojarlo en un servidor siempre encendido o abrir un túnel protegido a un ordenador. Este proyecto no incluye ninguna de las dos opciones.
- **Tiempo:** el plan gratuito de Vercel permite hasta [300 s por petición](https://vercel.com/docs/functions/limitations). Los cuatro turnos pueden tardar 120 s como máximo. Después, el navegador espera la síntesis hasta 150 s.
- **Coste:** la API no tiene inicio de sesión ni límite de peticiones. Cada debate completo hace 2 llamadas a OpenAI y 2 a Mistral, y las paga el dueño de las claves. Conviene poner límites de gasto en ambas cuentas.

## Comprobar el código

```powershell
npm run typecheck
npm run lint
npm run build
```
