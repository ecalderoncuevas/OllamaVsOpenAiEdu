import "server-only"

import OpenAI from "openai"

import type { ChatMessage } from "@/lib/chat"
import type { ErrorCode } from "@/lib/debate"
import { ESQUEMA_INTERVENCION } from "@/lib/expresiones"
import { DebateError } from "@/lib/server/errors"

export const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-6-luna"

function fail(code: ErrorCode, message: string) {
  return new DebateError("openai", code, message)
}

function toDebateError(error: unknown) {
  if (error instanceof OpenAI.APIConnectionError) {
    return fail("unavailable", "No se pudo conectar con OpenAI.")
  }
  if (error instanceof OpenAI.AuthenticationError) {
    return fail("unauthorized", "OpenAI ha rechazado la clave.")
  }
  if (error instanceof OpenAI.RateLimitError) {
    return fail(
      "rate_limited",
      error.code === "insufficient_quota"
        ? "La cuenta de OpenAI no tiene saldo disponible."
        : "Se ha alcanzado el límite de peticiones de OpenAI."
    )
  }
  if (
    error instanceof OpenAI.NotFoundError ||
    error instanceof OpenAI.PermissionDeniedError
  ) {
    return fail(
      "model_unavailable",
      `La cuenta de OpenAI no puede usar el modelo "${OPENAI_MODEL}".`
    )
  }
  if (error instanceof OpenAI.APIError) {
    return fail("provider_error", "OpenAI ha devuelto un error.")
  }
  return error
}

export async function askOpenAI(
  instructions: string,
  messages: ChatMessage[],
  signal: AbortSignal
) {
  let response: OpenAI.Responses.Response
  try {
    // Sin reintentos: cada turno es una sola llamada con su tiempo máximo.
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      maxRetries: 0,
    })
    response = await client.responses.create(
      {
        model: OPENAI_MODEL,
        instructions,
        input: messages,
        reasoning: { effort: "low" },
        // Obliga a responder con {"texto", "expresion"}. Aun así, el servidor
        // valida la expresión en lib/server/debate.ts.
        text: {
          format: {
            type: "json_schema",
            name: "intervencion",
            schema: ESQUEMA_INTERVENCION,
            strict: true,
          },
        },
        max_output_tokens: 2000,
        store: false,
      },
      { signal }
    )
  } catch (error) {
    if (signal.aborted) throw error
    throw toDebateError(error)
  }

  if (response.status !== "completed" || !response.output_text.trim()) {
    throw fail("invalid_response", "OpenAI no devolvió una respuesta completa.")
  }
  return response.output_text
}
