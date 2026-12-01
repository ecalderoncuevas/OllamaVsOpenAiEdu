import type { ErrorCode } from "@/lib/debate"

export const DEFAULT_OLLAMA_MODEL = "deepseek-r1:8b"

export type OllamaConnection = {
  url: string
  model: string
  signal: AbortSignal
  headers?: Record<string, string>
  fetchOptions?: RequestInit
}

type OllamaChunk = {
  response?: string
  done?: boolean
  done_reason?: string
  error?: string
}

export class OllamaError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string
  ) {
    super(message)
    this.name = "OllamaError"
  }
}

async function getResponseError(response: Response, model: string) {
  const data = await response.json().catch(() => null)
  const detail = typeof data?.error === "string" ? data.error : ""

  if (response.status === 401) {
    return new OllamaError(
      "unauthorized",
      "El proxy de Ollama ha rechazado el token."
    )
  }
  // Un túnel apagado también puede devolver 404, pero no el error de Ollama.
  if (response.status === 404 && detail.includes("not found")) {
    return new OllamaError(
      "model_unavailable",
      `El modelo "${model}" no está instalado en Ollama.`
    )
  }
  if (response.status === 404 || response.status >= 502) {
    return new OllamaError("unavailable", "Ollama no está disponible.")
  }
  return new OllamaError(
    "provider_error",
    `Ollama ha devuelto un error ${response.status}.`
  )
}

// Plantilla de DeepSeek-R1 con el razonamiento ya cerrado, para que responda
// directamente. Con /api/chat, el modelo puede pasar más de dos minutos
// razonando sin llegar a responder, incluso con "think: false".
// Esta plantilla solo sirve para modelos deepseek-r1.
function toDeepSeekPrompt(system: string, user: string) {
  // Se quitan las marcas especiales para que el texto no pueda imitarlas.
  const clean = (text: string) => text.replace(/<｜[^｜]*｜>|<\/?think>/g, "")
  return `<｜begin▁of▁sentence｜>${clean(system)}<｜User｜>${clean(user)}<｜Assistant｜><think>\n\n</think>\n\n`
}

// Ollama responde en NDJSON: un JSON por línea. Aquí se devuelve el texto según
// va llegando. Lo usan tanto el servidor como el navegador.
export async function* streamOllama(
  connection: OllamaConnection,
  system: string,
  user: string,
  format: object
): AsyncGenerator<string> {
  const { url, model, signal, headers, fetchOptions } = connection

  let response: Response
  try {
    response = await fetch(`${url.replace(/\/+$/, "")}/api/generate`, {
      ...fetchOptions,
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        model,
        prompt: toDeepSeekPrompt(system, user),
        raw: true,
        format,
        stream: true,
        options: { num_ctx: 8192, num_predict: 1200, temperature: 0.2 },
      }),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new OllamaError("unavailable", "No se pudo conectar con Ollama.")
  }

  if (!response.ok) throw await getResponseError(response, model)
  if (!response.body) {
    throw new OllamaError("invalid_response", "Ollama no devolvió contenido.")
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  let finished = false

  function parseLine(line: string) {
    if (!line.trim()) return ""

    let chunk: OllamaChunk
    try {
      chunk = JSON.parse(line) as OllamaChunk
    } catch {
      throw new OllamaError(
        "invalid_response",
        "Ollama devolvió una respuesta que no se puede leer."
      )
    }

    if (chunk.error) {
      throw new OllamaError("provider_error", "Ollama falló al responder.")
    }
    if (chunk.done) {
      if (chunk.done_reason === "length") {
        throw new OllamaError(
          "invalid_response",
          "Ollama se quedó sin espacio para terminar la respuesta."
        )
      }
      finished = true
    }
    return chunk.response ?? ""
  }

  try {
    while (true) {
      let result: ReadableStreamReadResult<Uint8Array>
      try {
        result = await reader.read()
      } catch (error) {
        if (signal.aborted) throw error
        throw new OllamaError("unavailable", "Se cortó la conexión con Ollama.")
      }

      buffer += result.done
        ? decoder.decode()
        : decoder.decode(result.value, { stream: true })
      const lines = buffer.split("\n")
      buffer = result.done ? "" : (lines.pop() ?? "")

      for (const line of lines) {
        const text = parseLine(line)
        if (text) yield text
      }
      if (result.done) break
    }
  } finally {
    // Si se deja de leer antes de tiempo, también se detiene la generación.
    await reader.cancel().catch(() => {})
  }

  if (!finished) {
    throw new OllamaError("unavailable", "Ollama cortó la respuesta.")
  }
}
