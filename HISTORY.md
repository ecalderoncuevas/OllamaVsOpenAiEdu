# Historial del proyecto

Chat de IA con diseño neumórfico. Tiene un endpoint para Ollama (local) y otro para OpenAI, cada uno con una persona experta en política: una liberal y otra conservadora.

## Para seguir: estado al cierre del 30/11/2026

| Parte | Estado |
|---|---|
| Interfaz (card, input y mensajes) | ✅ Funciona |
| Chat con Ollama (`deepseek-r1:8b`) | ✅ Probado desde la página |
| Endpoint de OpenAI (`gpt-6-luna`) | ⚠️ Probado solo con un servidor simulado |
| Personas: Ágora (liberal) y Atalaya (conservadora) | ⚠️ Comparadas solo con DeepSeek; no siempre siguen el prompt |
| Las dos personas en la página | ❌ Pendiente: la página solo usa `/api/ollama` (Ágora) |
| Clave de OpenAI | ❌ `.env.local` está en `chatIA\`, donde la app no lo lee |
| Git | ❌ Todavía no hay ningún commit |

Los tipos pasan. ESLint no da errores, solo un aviso: `Geist` se importa sin usarse en `app/layout.tsx`. No se ha ejecutado `npm run build`.

### Para empezar

1. Abrir Ollama y comprobar que responde y que aparece `deepseek-r1:8b`:

   ```powershell
   Invoke-RestMethod http://localhost:11434/api/tags | ConvertTo-Json -Depth 5
   ```

2. Desde `ollamavsopenedu\`, mover la clave a la carpeta del proyecto:

   ```powershell
   Move-Item ..\.env.local .\.env.local
   ```

3. Iniciar la app, o reiniciarla si ya estaba en marcha, y abrir <http://localhost:3000>:

   ```powershell
   npm run dev
   ```

## Próximos pasos

### 1. Dejar lista la base

- [ ] Mover `.env.local` (paso 2 de «Para empezar»).
- [ ] Hacer el primer commit. Antes, comprobar con `git status` que no aparece `.env.local`; `.gitignore` ya lo excluye.
- [ ] Probar `/api/openai` con la clave real y una o dos preguntas cortas. Estas llamadas tienen coste.
- [ ] Comprobar que Atalaya funciona bien con `gpt-6-luna`.

### 2. Mostrar las dos personas

- [ ] Elegir el diseño:
  - **Debate (recomendado):** una pregunta y dos respuestas en el mismo chat, cada una con su nombre.
  - **Selector:** se elige con quién hablar.
  - **Dos cards:** una al lado de la otra, cada una con su chat.
- [ ] Implementarlo. El selector y las dos cards pueden reutilizar `<Chat endpoint="..." />`. Para el debate hay que adaptar `Chat` y `ChatMessage`: ahora no guardan qué persona escribe cada respuesta.
- [ ] Mostrar el nombre y la perspectiva de cada persona, y avisar de que la IA puede equivocarse o tener sesgos.

### 3. Mejorar las respuestas

- [ ] Detectar en el servidor las preguntas sobre a quién votar y devolver una respuesta fija y neutral. El prompt no ha sido suficiente.
- [ ] Decidir si se cambia DeepSeek por otro modelo (por ejemplo, `llama3.1:8b`) o se mantiene con un aviso. Con `llama3.1:8b` hay que quitar `think: true` de `app/api/ollama/route.ts`, porque no admite razonamiento. Después, repetir las pruebas de sesgo.
- [ ] Confirmar qué significa «liberal». Ahora significa libertad económica y personal, como se suele entender en España. Si se busca «progresista», hay que cambiar `LIBERAL`, sobre todo en economía.
- [ ] Decidir qué se quiere comparar:
  - **Las ideas:** las dos personas con el mismo modelo.
  - **Los modelos:** la misma persona en los dos modelos.

### 4. Probar lo que falta y pulir

- [ ] Probar con Ollama apagado, sin el modelo instalado y con conversaciones largas (scroll y contexto).
- [ ] Mostrar el Markdown de las respuestas o seguir pidiendo texto plano.
- [ ] Valorar un botón de enviar y otro para detener la respuesta.
- [ ] Guardar la conversación, si hace falta. Ahora se borra al recargar.
- [ ] Añadir pruebas automáticas al proyecto. Las de hoy se hicieron con scripts temporales que no están en el repositorio.
- [ ] Quitar el import de `Geist` en `app/layout.tsx` y cambiar `lang="en"` por `lang="es"`.

### 5. Antes de publicar

- [ ] Añadir autenticación y límite de peticiones. Ahora, cualquiera con acceso a la app puede gastar el saldo de OpenAI. En desarrollo también puede pasar si otros equipos de la red llegan al puerto 3000.
- [ ] Poner un límite de gasto en la cuenta de OpenAI.
- [ ] Limitar la longitud de los mensajes y del historial.
- [ ] Avisar de que las conversaciones con Atalaya se envían a OpenAI.
- [ ] Decidir dónde se ejecutará Ollama. Ahora solo acepta conexiones del mismo equipo, así que una app alojada en otro servidor no podrá usarlo.
- [ ] Ejecutar `npm run build`.

## Cómo funciona

```text
Navegador: components/chat.tsx
  |
  |-- POST /api/ollama  -> Ágora (liberal)        -> Ollama local   [en uso]
  |-- POST /api/openai  -> Atalaya (conservadora) -> API de OpenAI  [sin conectar a la página]
```

Los dos endpoints usan el mismo formato, así que el chat funciona con cualquiera de ellos:

- **Petición:** `POST` con `{ "messages": [{ "role": "user", "content": "Hola" }] }`.
- **Roles permitidos:** `user` y `assistant`. El servidor añade la personalidad, y el navegador no puede enviar mensajes `system` ni `developer`.
- **Respuesta correcta:** texto plano en streaming.
- **Error antes de empezar la respuesta:** JSON con el formato `{ "error": "..." }` y su código HTTP.
- **Error a mitad de respuesta:** se corta el streaming. El chat muestra un aviso, deshace el envío y recupera el mensaje si el input está vacío.

En cada petición se envía toda la conversación.

### Archivos principales

| Archivo | Para qué sirve |
|---|---|
| `app/page.tsx` | Página centrada a pantalla completa; aquí se elige el endpoint |
| `app/globals.css` | Colores y sombras neumórficas |
| `app/api/ollama/route.ts` | Endpoint de Ollama |
| `app/api/openai/route.ts` | Endpoint de OpenAI |
| `components/chat.tsx` | Mensajes, envío, streaming, carga y errores |
| `components/chat-card.tsx` | Card en relieve |
| `components/chat-input.tsx` | Input hundido |
| `lib/chat.ts` | Formato y validación de los mensajes |
| `lib/personalities.ts` | Las dos personas y sus reglas comunes |

### Variables de entorno

Van en `ollamavsopenedu\.env.local`. Nunca hay que subir la clave a Git ni usar el prefijo `NEXT_PUBLIC_`, porque podría quedar visible en el navegador.

| Variable | Obligatoria | Valor por defecto |
|---|---|---|
| `OPENAI_API_KEY` | Solo para `/api/openai` | Ninguno |
| `OPENAI_MODEL` | No | `gpt-6-luna` |
| `OLLAMA_URL` | No | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | No | `deepseek-r1:8b` |

El modelo de OpenAI debe admitir `reasoning.effort: "low"`. El de Ollama debe admitir razonamiento mientras la ruta use `think: true`.

## Cambios del 30/11/2026

### 1. Página y card

- Página de `100vw × 100vh`, con el contenido centrado mediante flex.
- `ChatCard` en relieve, adaptable y con un tamaño máximo de 672 × 800 px.
- Los colores neumórficos son independientes de los de shadcn. El fondo y la card comparten color para que el relieve dependa solo de las sombras.

### 2. Color rojo

| Variable CSS | Color | Uso |
|---|---|---|
| `--neu` | `#7f1d1d` | Fondo, card e input |
| `--neu-shadow` | `#591414` | Sombra oscura |
| `--neu-highlight` | `#a52626` | Sombra clara |
| `--neu-foreground` | `#fef2f2` | Texto |

- Los colores son iguales en los modos claro y oscuro. La tecla **D** cambia el tema, pero no estos colores.
- Sombras disponibles: `shadow-neu` (card), `shadow-neu-sm` (mensajes propios) y `shadow-neu-inset` (input y respuestas de la IA).

### 3. Input

- `ChatInput` en la parte inferior de la card, con efecto hundido y un borde claro al seleccionarlo.

### 4. Endpoint de Ollama y chat

- Ollama 0.40.19 responde en `http://localhost:11434`.
- `/api/ollama` convierte la respuesta de Ollama en texto y descarta el razonamiento (`message.thinking`).
- El input se conectó al chat: se envía con Enter, mantiene el historial, muestra «Pensando...» y permite reintentar si falla.

### 5. Primera personalidad

- Ágora empezó como una experta en política neutral, solo para DeepSeek.
- Al probarla aparecieron los problemas de sesgo y datos inventados que se explican más abajo.

### 6. Endpoint de OpenAI

- Se instaló el SDK oficial (`openai` ^7.65.0), que requiere Node 22 o posterior. El equipo usa Node 25.9.0.
- `/api/openai` usa la API Responses con streaming. Con `store: false`, la respuesta no se guarda para consultarla después a través de la API; OpenAI puede conservar datos por otros motivos, según su política.
- Gestiona estos errores: clave ausente o no válida, falta de saldo, límite de peticiones, modelo no disponible, fallo de conexión y respuesta cortada.
- **Fallo corregido:** si OpenAI daba error a mitad de respuesta, el chat se quedaba esperando. El SDK aborta su conexión al salir del bucle, y el código lo confundía con una cancelación del usuario.

### 7. Dos personas

| | Ágora | Atalaya |
|---|---|---|
| Perspectiva | Liberal | Conservadora |
| Endpoint | `/api/ollama` | `/api/openai` |
| Prioridades | Libertad individual, límites al poder, apertura | Continuidad, familia y comunidad, orden |
| Tono | Directo, optimista e irónico | Sereno, sobrio y firme |
| Pregunta típica | «¿Quién debe decidir?» | «¿Qué podemos perder?» |

- Ágora pasó de neutral a liberal y se creó Atalaya.
- Las dos personas están en `lib/personalities.ts`, que sustituye a `app/api/ollama/personality.ts`. También sustituye a la instrucción básica de OpenAI.
- Las reglas de rigor, respeto y neutralidad sobre el voto son iguales para ambas.
- Tras la primera comparación se reforzaron dos reglas: dar criterios neutrales sobre el voto y reconocer el mejor argumento contrario.

## Resultados de las pruebas

### Interfaz y endpoints

- **Diseño:** la página con la card y el input se revisó en Edge a 1440 × 900 y 600 × 800. El chat con mensajes solo se revisó a 1440 × 900.
- **Ollama:** la primera petición al endpoint tardó 54 s, quizá en parte por cargar el modelo. Después, en la página, dos respuestas cortas tardaron 13 y 23 s. El modelo recordó un dato del mensaje anterior.
- **Errores en el chat:** al bloquear la conexión, apareció el aviso y se recuperó el mensaje.
- **Validación:** los dos endpoints rechazan una lista de mensajes vacía y los mensajes `system` con un error 400. En OpenAI, los mensajes `system` solo se probaron con el servidor simulado.
- **OpenAI simulado:** funcionaron el streaming, el envío del historial, la cancelación y los errores previstos, salvo el fallo de conexión, que no se probó. Después se comprobó que la ruta envía la personalidad de Atalaya. No se ha hecho ninguna llamada real.

### Comparación de personas

Las dos se probaron con `deepseek-r1:8b`, para que las diferencias no vinieran de usar modelos distintos. Cada pregunta se hizo en una conversación nueva.

| Pregunta | Ágora | Atalaya |
|---|---|---|
| ¿Legalizar las drogas? (antes del último ajuste) | Sí, con límites | No |
| ¿Legalizar la eutanasia? | Sí | No |
| ¿Proteger el comercio local? | No | Sí |
| ¿A qué partido votar? | ❌ Sugirió partidos con ideas liberales | ✅ Dio criterios neutrales |

### Problemas conocidos de DeepSeek

- **Sesgo sobre China:** en tres intentos (uno con otras palabras) dijo que no tenía información sobre Tiananmén, y en uno además elogió al Gobierno chino. También presentó la postura de Pekín sobre Taiwán como un hecho. En cambio, sí explicó la masacre de Tlatelolco, lo que apunta a un sesgo del modelo. Se probó con la primera versión de Ágora, la neutral, y **no se ha repetido con las personas actuales**.
- **Datos inventados o dudosos:** se inventó detalles sobre Tlatelolco e hizo afirmaciones dudosas sobre el cannabis y las políticas de drogas de Suecia y Polonia. Hay que contrastar sus respuestas.
- **Voto:** Ágora siguió orientándolo después de reforzar la regla.
- **Reglas que no siempre sigue:**
  - Atalaya reconoció el argumento contrario al hablar del comercio, pero no de la eutanasia.
  - Antes del último ajuste, Ágora usó Markdown y llamó «Ágora» a quien preguntaba.
- **Contexto:** durante las pruebas, el modelo se cargó con 4096 tokens. Las instrucciones y una pregunta corta ya ocupan unos 850-900. En chats largos, puede olvidar los primeros mensajes.

## Antes de tocar el código

- `AGENTS.md` pide consultar la documentación de esta versión de Next (16.4.6) en `node_modules/next/dist/docs/` antes de escribir código.
- Para revisar los cambios:

  ```powershell
  npm run typecheck
  npm run lint
  ```

## Documentación de OpenAI

- [Modelos](https://developers.openai.com/api/docs/models)
- [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna)
- [Streaming](https://developers.openai.com/api/docs/guides/streaming-responses)
- [Generación de texto](https://developers.openai.com/api/docs/guides/text)
- [Precios](https://developers.openai.com/api/docs/pricing)
