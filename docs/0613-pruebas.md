# 0613 · Pruebas de la Mesa de debate IA

Pruebas hechas el 01/12/2026 en local, con la versión compilada (`npm run build` y `next start`). Se usaron los servicios reales:

| Participante | Servicio | Modelo |
|---|---|---|
| OpenAI | API de OpenAI | `gpt-6-luna` |
| Mistral | API de Mistral | `mistral-small-latest` |
| Moderadora | DeepSeek en local, con Ollama | `deepseek-r1:8b` |

La pregunta de las pruebas 1, 2 y 4 fue: **«¿Debería el Estado limitar el precio de los alquileres?»**. Las respuestas completas están en la carpeta [pruebas](pruebas). En esos archivos se ha añadido `status`, con el código HTTP. Los textos cambian en cada ejecución.

## Cómo repetir las pruebas

Con Ollama (`npm run ollama`) y la app (`npm run dev`) en marcha, en otra terminal:

```powershell
node scripts/probar.mjs debate
node scripts/probar.mjs perfil
node scripts/probar.mjs pregunta-vacia
node scripts/probar.mjs perfil-desconocido
```

El registro aparece en la terminal de la app. Su código entre corchetes coincide con el `requestId` de la respuesta.

Para probar la web desplegada, añade su dirección al final, por ejemplo: `node scripts/probar.mjs debate https://tu-app.vercel.app`. En ese caso, el registro está en la sección **Logs** del proyecto en Vercel. En Vercel, `debate` y `perfil` devuelven un 503 de Ollama con los 4 turnos, porque la síntesis la pide el navegador. Para ver la respuesta completa del servidor, hay que hacer la prueba en local.

## 1. Debate completo

**Resultado:** HTTP 200 en 56,2 s, con 4 turnos y la síntesis de DeepSeek. [Respuesta completa](pruebas/1-debate-completo.json).

Registro del servidor, con las llamadas a los tres servicios (dos a OpenAI, dos a Mistral y una a DeepSeek):

```text
[debate 782c21c8] Petición válida: empieza el debate
[debate 782c21c8] -> OpenAI | modelo=gpt-6-luna perfil=progresista ronda=1
[debate 782c21c8] <- OpenAI | OK en 9564 ms
[debate 782c21c8] -> Mistral | modelo=mistral-small-latest perfil=conservadora ronda=1
[debate 782c21c8] <- Mistral | OK en 2831 ms
[debate 782c21c8] -> OpenAI | modelo=gpt-6-luna perfil=progresista ronda=2
[debate 782c21c8] <- OpenAI | OK en 11674 ms
[debate 782c21c8] -> Mistral | modelo=mistral-small-latest perfil=conservadora ronda=2
[debate 782c21c8] <- Mistral | OK en 2484 ms
[debate 782c21c8] -> DeepSeek (Ollama) | modelo=deepseek-r1:8b moderadora
[debate 782c21c8] <- DeepSeek (Ollama) | OK en 29567 ms
[debate 782c21c8] Debate completo
```

El registro no guarda claves, instrucciones, preguntas ni respuestas.

En la segunda ronda, cada modelo responde al otro. Por ejemplo, OpenAI contesta al argumento de Mistral sobre Berlín y Barcelona:

> «Mistral acierta en algo esencial: limitar precios no sustituye construir y movilizar vivienda asequible. Pero Berlín y Barcelona no demuestran por sí solas que los controles causen una subida generalizada […]»

## 2. Personalidades

Se repitió la pregunta cambiando **solo** el perfil de Mistral, de `conservadora` a `ecologista`. OpenAI siguió con `progresista`. **Resultado:** HTTP 200 en 35,0 s. [Respuesta completa](pruebas/2-mistral-ecologista.json).

### Cómo llega el perfil al modelo

1. La página envía el identificador del perfil: `"profiles": { "openai": "progresista", "mistral": "ecologista" }`.
2. `app/api/debate/route.ts` comprueba que el perfil existe.
3. `getInstructions()`, en `lib/server/personalities.ts`, crea las instrucciones con los valores, las posturas y el estilo del perfil. También indica cuál es el perfil del rival. Las reglas de respeto y rigor son iguales para todos.
4. `lib/server/mistral.ts` envía las instrucciones en el mensaje `system`. `lib/server/openai.ts` las envía en el campo `instructions`.
5. Además, `toChatMessages()`, en `lib/debate.ts`, envía a cada modelo la pregunta y los turnos anteriores: los suyos como `assistant` y los del rival como `user`.

El navegador solo envía el identificador. Las instrucciones se crean en el servidor.

### Diferencia concreta

En su segunda intervención, Mistral propuso soluciones distintas:

| `conservadora` | `ecologista` |
|---|---|
| «Prefiero incentivos fiscales para que los propietarios alquilen —como la reducción del IBI para viviendas en alquiler asequible— o bonificaciones a la rehabilitación […]» | «[…] expropiación temporal con indemnización justa para viviendas vacías más de un año. Tercero, construir vivienda pública en suelo público, priorizando cooperativas.» |

Con el perfil conservador, Mistral confía sobre todo en los incentivos y la libertad de contrato, en línea con los valores de propiedad privada y libre empresa. Con el ecologista, propone más intervención pública y cooperativas. En su primera intervención también pregunta «¿qué mundo queremos dejar…?», una idea que aparece en el estilo de ese perfil.

Los modelos no dan siempre la misma respuesta, y las intervenciones de OpenAI también cambiaron. Por eso, dos ejecuciones muestran una diferencia coherente con el perfil, pero no demuestran que todo el cambio se deba a él.

## 3. Entrada inválida

| Prueba | Estado | Mensaje |
|---|---|---|
| Pregunta vacía (solo espacios) | 400 | «La pregunta no puede estar vacía.» |
| Perfil desconocido (`pirata`) | 400 | «El perfil de Mistral no existe. Perfiles disponibles: conservadora, liberal, progresista, ecologista.» |

Respuesta a la pregunta vacía:

```json
{
  "requestId": "03e771b6",
  "error": {
    "stage": "validation",
    "code": "invalid_request",
    "message": "La pregunta no puede estar vacía."
  },
  "turns": [],
  "moderation": null
}
```

Registro de las dos peticiones, sin ninguna llamada:

```text
[debate 03e771b6] Petición rechazada: no se llama a ningún modelo
[debate a2f70fea] Petición rechazada: no se llama a ningún modelo
```

También se comprobó con servidores simulados de OpenAI y Mistral: tras enviar una pregunta vacía y un perfil desconocido, **no recibieron ninguna llamada**.

## 4. Ollama no disponible

### Con Ollama parado

**Resultado:** HTTP 503 en 24,9 s. El servicio indica que ha fallado Ollama y conserva los 4 turnos. [Respuesta completa](pruebas/4-ollama-parado.json).

```json
"error": {
  "stage": "ollama",
  "code": "unavailable",
  "message": "No se pudo conectar con Ollama."
}
```

```text
[debate 4a69ec02] -> DeepSeek (Ollama) | modelo=deepseek-r1:8b moderadora
[debate 4a69ec02] <- DeepSeek (Ollama) | ERROR: unavailable, en 1 ms
```

### Después de reiniciar Ollama

Se inició de nuevo con `npm run ollama`, sin reiniciar la app. **Resultado:** HTTP 200 en 57,4 s, con 4 turnos y la síntesis. [Respuesta completa](pruebas/4-ollama-reiniciado.json).

```text
[debate 8cee7917] -> DeepSeek (Ollama) | modelo=deepseek-r1:8b moderadora
[debate 8cee7917] <- DeepSeek (Ollama) | OK en 30942 ms
[debate 8cee7917] Debate completo
```

## Otros fallos comprobados

Para no gastar saldo, estas pruebas se hicieron con OpenAI y Mistral simulados. En todas se indica qué servicio ha fallado y se conservan los turnos terminados.

| Fallo simulado | OpenAI | Mistral |
|---|---|---|
| Clave rechazada (401) | 502 | 502 |
| Modelo no disponible (404) | No probado | 502 |
| Límite de peticiones (429) | 503 | 503 |
| Error del proveedor (500) | 502 | 502 |
| Conexión cortada | 503 | 503 |
| Respuesta vacía | 502 | No probado |
| Respuesta que no se puede leer | No probado | 502 |
| Respuesta incompleta | No probado | 502 |
| Sin respuesta en 30 s | 504 | 504 |

El proveedor simulado incluía un texto secreto en sus errores 401, 404, 429 y 500. Ese texto no apareció en las respuestas del servicio.

También se comprobó lo siguiente:

- **Tiempo máximo de DeepSeek:** en dos debates reales, una versión anterior superó los 150 s y el servicio devolvió un 504 con `stage: "ollama"`.
- **Claves:** tras compilar, se buscaron las claves de OpenAI y Mistral en los archivos que recibe el navegador y no aparecieron. Git ignora `.env.local`.
- **Configuración de Vercel, simulada en local (`VERCEL=1`):** el servicio devuelve un 503 y conserva los 4 turnos. Después, la página pide la síntesis automáticamente a Ollama y la muestra.
- **CORS:** Ollama acepta la web indicada en `OLLAMA_ORIGINS` (204) y rechaza otra distinta (403).
- **Síntesis desde el navegador:** en Edge, con la app en local, la página llamó directamente a Ollama y mostró la síntesis de DeepSeek.

- **App desplegada en Vercel, con la síntesis desde el navegador:** se abrió en Edge la primera versión publicada, que pedía la síntesis con un botón. Con el permiso de red local concedido, la web llamó a Ollama (200) y mostró la síntesis de DeepSeek. Sin el permiso, Edge bloqueó la llamada y la página mostró qué revisar. Para no gastar saldo, la respuesta de `/api/debate` se sustituyó por un debate real guardado; la llamada a DeepSeek fue real. En este caso, la síntesis no la pide el servidor.

En Vercel, el servidor no puede completar la síntesis porque no tiene acceso a Ollama. La llamada del servidor a DeepSeek se demuestra en local, en las pruebas 1, 2 y 4.

## Problema resuelto: DeepSeek no terminaba la síntesis

Con `/api/chat`, DeepSeek seguía razonando después de 2.500 tokens, más de 2 minutos, sin empezar la respuesta. Pasaba incluso con `think: false`.

La solución fue usar `/api/generate` con la plantilla de DeepSeek y el razonamiento ya cerrado. Además, el campo `format` obliga al modelo a devolver un JSON con la estructura indicada. En las cinco pruebas de este cambio, con los debates anteriores guardados, el JSON fue válido y la síntesis tardó entre 10 y 25 s. En los tres debates completos posteriores, tardó entre 23 y 31 s.

## Limitaciones observadas

- **DeepSeek puede resumir mal.** En la prueba 1, dijo que, según OpenAI, Berlín y Barcelona demuestran que los controles pueden funcionar. En realidad, OpenAI dijo que esos casos no demuestran por sí solos que los controles causen una subida generalizada. En la prueba 4, incluyó una discrepancia dentro de los acuerdos. El formato del JSON está controlado, pero hay que revisar el contenido.
- **Los datos de los modelos no están comprobados.** Por ejemplo, en la prueba 1 Mistral afirmó que en España hay «más de 3,4 millones de viviendas vacías» y que Austria tiene libertad de precios «en el 80% del mercado», sin citar fuentes.
