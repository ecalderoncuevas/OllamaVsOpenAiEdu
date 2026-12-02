import "server-only"

import type { ChatMessage } from "@/lib/chat"
import type { ErrorCode } from "@/lib/debate"
import { DebateError } from "@/lib/server/errors"

export const MISTRAL_MODEL = process.env.MISTRAL_MODEL || "mistral-small-latest"

// Se puede cambiar para hacer pruebas con un servidor simulado.
const MISTRAL_URL = process.env.MISTRAL_BASE_URL || "https://api.mistral.ai/v1"

type MistralResponse = {
  choices?: { finish_reason?: string; message?: { content?: unknown } }[]
}

function fail(code: ErrorCode, message: string) {
  return new DebateError("mistral", code, message)
}

function getStatusError(status: number) {
  if (status === 401) {
    return fail("unauthorized", "Mistral ha rechazado la clave.")
  }
  if (status === 403 || status === 404) {
    return fail(
      "model_unavailable",
      `La cuenta de Mistral no puede usar el modelo "${MISTRAL_MODEL}".`
    )
  }
  if (status === 429) {
    return fail(
      "rate_limited",
      "Se ha alcanzado el límite de uso o de peticiones de Mistral."
    )
  }
  return fail("provider_error", `Mistral ha devuelto un error ${status}.`)
}

export async function askMistral(
  instructions: string,
  messages: ChatMessage[],
  signal: AbortSignal
) {
  let response: Response
  try {
    response = await fetch(`${MISTRAL_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
      },
      body: JSON.stringify({
        model: MISTRAL_MODEL,
        messages: [{ role: "system", content: instructions }, ...messages],
        // Responde con un objeto JSON. La forma se pide en las instrucciones y
        // el servidor la valida en lib/server/debate.ts.
        response_format: { type: "json_object" },
        max_tokens: 1000,
      }),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw fail("unavailable", "No se pudo conectar con Mistral.")
  }

  if (!response.ok) throw getStatusError(response.status)

  let data: MistralResponse | null
  try {
    data = (await response.json()) as MistralResponse | null
  } catch (error) {
    if (signal.aborted) throw error
    throw fail("invalid_response", "No se pudo leer la respuesta de Mistral.")
  }

  const choice = data?.choices?.[0]
  const content = choice?.message?.content
  if (
    choice?.finish_reason !== "stop" ||
    typeof content !== "string" ||
    !content.trim()
  ) {
    throw fail(
      "invalid_response",
      "Mistral no devolvió una respuesta completa."
    )
  }
  return content
}
