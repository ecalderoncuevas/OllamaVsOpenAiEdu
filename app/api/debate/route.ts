import {
  MAX_QUESTION_LENGTH,
  type DebateFailure,
  type DebateSuccess,
  type Profiles,
  type Turn,
} from "@/lib/debate"
import { isProfileId, PROFILE_IDS } from "@/lib/profiles"
import { log, runDebate } from "@/lib/server/debate"
import { DebateError } from "@/lib/server/errors"

// En segundos. Es el máximo del plan gratuito de Vercel.
export const maxDuration = 300

function invalid(message: string) {
  return new DebateError("validation", "invalid_request", message)
}

function parseInput(body: unknown): { question: string; profiles: Profiles } {
  if (typeof body !== "object" || body === null) {
    throw invalid("El cuerpo de la petición debe ser un objeto JSON.")
  }

  const { question, profiles } = body as Record<string, unknown>

  if (typeof question !== "string" || !question.trim()) {
    throw invalid("La pregunta no puede estar vacía.")
  }
  if (question.trim().length > MAX_QUESTION_LENGTH) {
    throw invalid(
      `La pregunta no puede superar los ${MAX_QUESTION_LENGTH} caracteres.`
    )
  }
  if (typeof profiles !== "object" || profiles === null) {
    throw invalid("Falta el perfil de cada participante.")
  }

  const { openai, mistral } = profiles as Record<string, unknown>
  const available = `Perfiles disponibles: ${PROFILE_IDS.join(", ")}.`

  if (!isProfileId(openai)) {
    throw invalid(`El perfil de OpenAI no existe. ${available}`)
  }
  if (!isProfileId(mistral)) {
    throw invalid(`El perfil de Mistral no existe. ${available}`)
  }

  return { question: question.trim(), profiles: { openai, mistral } }
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID().slice(0, 8)
  const turns: Turn[] = []

  try {
    // Se valida todo antes de llamar a ningún modelo.
    const body: unknown = await request.json().catch(() => null)
    const { question, profiles } = parseInput(body)

    log(requestId, "Petición válida: empieza el debate")
    const moderation = await runDebate(
      requestId,
      question,
      profiles,
      turns,
      request.signal
    )
    log(requestId, "Debate completo")

    return Response.json({
      requestId,
      question,
      profiles,
      turns,
      moderation,
    } satisfies DebateSuccess)
  } catch (cause) {
    const error =
      cause instanceof DebateError
        ? cause
        : new DebateError(
            "server",
            "internal_error",
            "Se ha producido un error inesperado en el servidor."
          )

    if (error.stage === "validation") {
      log(requestId, "Petición rechazada: no se llama a ningún modelo")
    } else if (error.stage === "server" && !request.signal.aborted) {
      // Solo el tipo de error: su mensaje podría incluir datos privados.
      const type = cause instanceof Error ? cause.name : typeof cause
      console.error(`[debate ${requestId}] Error inesperado: ${type}`)
    }

    const { stage, code, message, status } = error
    return Response.json(
      {
        requestId,
        error: { stage, code, message },
        turns,
        moderation: null,
      } satisfies DebateFailure,
      { status }
    )
  }
}
