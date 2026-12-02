import "server-only"

import type { Turn } from "@/lib/debate"
import { generateModeration, parseModeration } from "@/lib/moderator"
import { DEFAULT_OLLAMA_MODEL, OllamaError } from "@/lib/ollama"
import { DebateError } from "@/lib/server/errors"

export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL

export async function askModerator(
  question: string,
  turns: Turn[],
  signal: AbortSignal
) {
  // En Vercel, "localhost" es el servidor de Vercel, no el equipo con Ollama.
  // Con este error, la página pide la síntesis desde el navegador.
  if (process.env.VERCEL) {
    throw new DebateError(
      "ollama",
      "not_configured",
      "El servidor de Vercel no tiene acceso a Ollama. La síntesis se pide desde el navegador, al Ollama de quien abre la web."
    )
  }

  try {
    const content = await generateModeration(
      { url: "http://127.0.0.1:11434", model: OLLAMA_MODEL, signal },
      question,
      turns
    )
    return parseModeration(content)
  } catch (error) {
    if (error instanceof OllamaError) {
      throw new DebateError("ollama", error.code, error.message)
    }
    throw error
  }
}
