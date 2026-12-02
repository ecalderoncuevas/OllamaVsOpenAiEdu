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

OpenAI y Mistral debaten con normalidad. Después, la web conserva sus turnos, avisa de que no puede conectar con Ollama y permite reintentar la síntesis.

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
- **El navegador la reproduce.** Al mostrar un turno (con los botones, con las flechas ← → o al hacer clic en una burbuja) se ejecuta `avatar.play(turno.expresion)` en el avatar de ese modelo. Al retroceder se vuelve a reproducir.
- **Sin animación también se sabe quién habla.** El marco del avatar y la burbuja activa llevan borde y la etiqueta «Turno activo», y el nombre del modelo siempre va escrito. Con «reducir movimiento», los avatares usan `motion="reduce"`.

### Modo prueba

[`/prueba`](http://localhost:3000/prueba) carga un debate de ejemplo con un turno por cada una de las 28 expresiones, repartidos entre los tres avatares, más un turno con la expresión inválida `"feliz"` (se queda en reposo sin perder el texto) y una conclusión de ejemplo. Usa el mismo componente, la misma navegación y la misma función de reproducción que un debate real, y no necesita claves ni Ollama. Se entra desde el Dock, el menú «Expresiones» y el botón de la bienvenida.

### Diseño

Un escritorio de principios de los 2000 con la tarjeta de chat neumórfica en el centro:

- **Barra de menús de cristal** arriba (Archivo, Debate, Expresiones, Ayuda), con el interruptor de modo claro/oscuro, el estado de Ollama y la hora.
- **Dock** abajo con iconos pixelados propios en cuadrados «gominola». Al pasar el ratón crecen y muestran su nombre, y al pulsarlos rebotan. Iconos de escritorio a la derecha en pantallas anchas.
- **Ventanas con barra de título azul estilo XP** para la tarjeta, la pregunta, la bienvenida y la conclusión. El cuerpo de la tarjeta es del mismo color que el fondo y sale con doble sombra.
- **Botones neumórficos** que suben al pasar el ratón y se hunden al pulsar. «Debatir» lleva brillo Aqua y nunca está desactivado: si falta la pregunta, lo avisa.
- **Modo claro y oscuro** con los mismos tokens (`app/globals.css`). Por defecto sigue al sistema y recuerda la elección.
- Como mucho cuatro pegatinas Y2K, siempre fuera de la tarjeta salvo el rótulo verde de la ronda. Todos los iconos y pegatinas son propios.

| Archivo | Para qué sirve |
|---|---|
| `app/api/debate/route.ts` | Valida la petición y devuelve el JSON o el error |
| `lib/server/debate.ts` | Coordina los turnos, los tiempos máximos y el registro |
| `lib/server/openai.ts`, `mistral.ts` y `ollama.ts` | Llamada a cada servicio y sus errores |
| `app/api/moderacion/route.ts` | Valida la síntesis de DeepSeek generada en el navegador |
| `lib/server/personalities.ts` | Instrucciones de cada perfil, con sus gestos habituales |
| `lib/expresiones.ts` | Catálogo de las 28 expresiones y validación; lo usan el servidor y el navegador |
| `lib/debate-ejemplo.ts` | Debate de ejemplo del modo prueba |
| `lib/moderator.ts` y `lib/ollama.ts` | Síntesis y conexión con Ollama; las usan el servidor y el navegador |
| `lib/browser-moderator.ts` | Comprobación de Ollama y síntesis desde el navegador |
| `components/chat.tsx` | Ventana del debate: turnos, navegación y reproducción de expresiones |
| `components/avatar.tsx` | Avatar BoopFace de cada modelo |
| `components/escritorio.tsx` | Barra de menús, Dock, iconos de escritorio, pegatinas y leyenda de expresiones |
| `components/ventana.tsx` e `iconos.tsx` | Ventanas estilo XP e iconos pixelados |
| `components/contexto-escritorio.tsx` | Lo que comparten el escritorio y la tarjeta (Ollama, ventanas, nuevo debate) |
| `components/ollama-help.tsx` | Barra de estado, pasos y botón para comprobar Ollama |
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
