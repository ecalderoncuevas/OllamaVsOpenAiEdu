# Mesa de debate IA

OpenAI y Mistral debaten sobre una pregunta política, cada una con el perfil que se elija. Al terminar, DeepSeek modera con Ollama y resume los acuerdos, los desacuerdos y una cuestión abierta.

Los resultados de las pruebas están en [docs/0613-pruebas.md](docs/0613-pruebas.md).

## Cómo funciona

```text
Navegador -> POST /api/debate (servidor)
               1. Valida la pregunta y los perfiles
               2. OpenAI -> Mistral -> OpenAI -> Mistral
               3. DeepSeek (Ollama) hace la síntesis
               4. Devuelve un JSON
```

| Archivo | Para qué sirve |
|---|---|
| `app/api/debate/route.ts` | Valida la petición y devuelve el JSON o el error |
| `lib/server/debate.ts` | Coordina los turnos, los tiempos máximos y el registro |
| `lib/server/openai.ts`, `mistral.ts` y `ollama.ts` | Llamada a cada servicio y sus errores |
| `lib/server/personalities.ts` | Instrucciones de cada perfil |
| `lib/moderator.ts` y `lib/ollama.ts` | Síntesis y conexión con Ollama; las usan el servidor y el navegador |
| `lib/browser-moderator.ts` | Síntesis desde el navegador, sin pasar por el servidor |
| `components/chat.tsx` | Página |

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

**Respuesta correcta (200).** Hay 4 turnos, y la síntesis va aparte, en `moderation`:

```json
{
  "requestId": "782c21c8",
  "question": "...",
  "profiles": { "openai": "progresista", "mistral": "conservadora" },
  "turns": [
    {
      "speaker": "openai",
      "name": "OpenAI",
      "profile": "progresista",
      "model": "gpt-6-luna",
      "round": 1,
      "text": "..."
    }
  ],
  "moderation": {
    "moderator": "deepseek",
    "model": "deepseek-r1:8b",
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
| 503 | Falta configuración, no se puede conectar con un servicio o se ha alcanzado su límite de uso |
| 504 | Se supera el tiempo máximo: 30 s por turno y 150 s para DeepSeek |

## Usarla en tu ordenador

Necesitas Node.js 22 o posterior y Ollama con el modelo `deepseek-r1:8b`.

1. Ejecuta `npm install`.
2. Copia `.env.example` como `.env.local` y añade las claves de OpenAI y Mistral.
3. Arranca Ollama con `npm run ollama`. El comando usa `D:\Ollama` si existe; si no, usa la instalación y la carpeta de modelos por defecto. Si el puerto 11434 está ocupado, cierra antes la aplicación de Ollama.
4. En otra terminal, ejecuta `npm run dev` y abre <http://localhost:3000>.

## Subirla a Vercel

### Por qué Ollama no funciona sin más

`/api/debate` se ejecuta en los servidores de Vercel. Para ese código, `localhost` es el propio servidor de Vercel, no tu ordenador. Por eso no puede usar tu Ollama, aunque lo tengas abierto.

### Configuración básica

1. Importa el repositorio de GitHub en Vercel.
2. En **Settings > Environment Variables**, añade `OPENAI_API_KEY` y `MISTRAL_API_KEY`. No uses el prefijo `NEXT_PUBLIC_`: las claves quedarían visibles en el navegador.
3. Despliega la app. Si cambias alguna variable, vuelve a desplegarla.

Con esto funciona el debate entre OpenAI y Mistral. Para la síntesis de DeepSeek hay dos opciones.

### Opción A: el servidor usa Ollama mediante un túnel

**Es la opción para que la API desplegada haga todo el proceso**, como pide la actividad. Tu ordenador debe estar encendido.

```text
Vercel -> túnel (HTTPS) -> proxy con token (puerto 11435) -> Ollama (puerto 11434)
```

El túnel debe llevar al **proxy (11435)**, no a Ollama. Ollama no pide contraseña: si lo publicas directamente, cualquiera con la dirección podría usarlo o borrar tus modelos. El proxy exige un token y solo permite `POST /api/generate`. Si usas la red del centro, pregunta antes si puedes abrir un túnel.

1. Crea un token:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Guárdalo en `.env.local` como `OLLAMA_TOKEN=...`.
3. Instala [ngrok](https://ngrok.com/download), conecta tu cuenta y ejecuta cada comando en una terminal distinta:

   ```powershell
   npm run ollama
   npm run ollama:proxy
   ngrok http 11435
   ```

4. En Vercel, añade `OLLAMA_URL` (la dirección `https://...` de ngrok) y `OLLAMA_TOKEN` (el mismo token). Vuelve a desplegar la app.

El plan gratuito de ngrok incluye un [dominio fijo](https://ngrok.com/docs/gateway/http), así que no tendrás que cambiar `OLLAMA_URL` cada vez.

### Opción B: el navegador usa Ollama directamente

No necesita túnel. Si el servidor no puede usar Ollama, la página conserva el debate y muestra el botón **Moderar con el Ollama de este equipo**. Al pulsarlo, el navegador llama a `http://localhost:11434/api/generate`. El servidor sigue devolviendo un 503, porque no hace la síntesis.

1. En el `.env.local` de tu ordenador, añade la dirección exacta de tu web, sin `/` al final:

   ```text
   OLLAMA_ORIGINS=https://tu-app.vercel.app
   ```

2. Cierra Ollama por completo, también desde el icono junto al reloj, y ejecuta `npm run ollama`.
3. Comprueba el CORS:

   ```powershell
   curl.exe -i -X OPTIONS http://localhost:11434/api/generate -H "Origin: https://tu-app.vercel.app" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
   ```

   Debe responder `204` e incluir `Access-Control-Allow-Origin: https://tu-app.vercel.app`. Si responde `403`, la dirección no está permitida.

4. Pulsa el botón en la web. Si el navegador pide acceso a la red local o a este dispositivo, acéptalo.

Opcionalmente, puedes cambiar la dirección y el modelo con `NEXT_PUBLIC_OLLAMA_URL` y `NEXT_PUBLIC_OLLAMA_MODEL`. El modelo debe ser de la familia `deepseek-r1`. Los valores se fijan al compilar, así que después hay que volver a desplegar la app.

### Limitaciones

| | Opción A: túnel | Opción B: navegador |
|---|---|---|
| ¿Quién obtiene la síntesis? | Cualquiera que use la web, con **tu** Ollama | Quien tenga Ollama, el modelo y el CORS configurados en **su** equipo |
| ¿Qué tiene que estar encendido? | Tu ordenador, Ollama, el proxy y el túnel | El ordenador de quien usa la web y su Ollama |
| ¿Qué se ve en el navegador? | El debate y la síntesis | También la dirección de Ollama, el modelo y las instrucciones de la moderadora |

- **Claves:** las de OpenAI y Mistral, el token y las instrucciones de los perfiles no se envían al navegador. Las instrucciones de la moderadora están en el código de la página, aunque se use el túnel.
- **Navegadores en la opción B:** Chrome y Edge son la opción recomendada. Chrome puede [pedir permiso](https://developer.chrome.com/blog/local-network-access) para acceder a este equipo. Firefox no se ha probado, y Safari suele bloquear las llamadas desde una web HTTPS a `http://localhost`. En un móvil, `localhost` es el propio móvil, no tu ordenador.
- **Tiempo:** el plan gratuito de Vercel permite hasta [300 s por petición](https://vercel.com/docs/functions/limitations). La app puede tardar unos 270 s como máximo.
- **Coste:** la API no tiene inicio de sesión ni límite de peticiones. Cada debate válido completo hace 2 llamadas a OpenAI y 2 a Mistral, así que cualquiera que conozca la web puede gastar tu saldo. Pon límites de gasto en ambas cuentas y protege la web si no tiene que ser pública.

## Comprobar el código

```powershell
npm run typecheck
npm run lint
npm run build
```
