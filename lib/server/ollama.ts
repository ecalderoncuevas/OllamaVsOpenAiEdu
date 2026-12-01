import "server-only"

import type { Turn } from "@/lib/debate"
import { moderate } from "@/lib/moderator"
import { DEFAULT_OLLAMA_MODEL, OllamaError } from "@/lib/ollama"
import { DebateError } from "@/lib/server/errors"

export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL

export async function askModerator(
  question: string,
  turns: Turn[],
  signal: AbortSignal
) {
  const url = process.env.OLLAMA_URL
  const token = process.env.OLLAMA_TOKEN

  // En Vercel, "localhost" es el servidor de Vercel, no el equipo con Ollama.
  if (!url && process.env.VERCEL) {
    throw new DebateError(
      "ollama",
      "not_configured",
      "El servidor de Vercel no puede acceder a Ollama: falta configurar OLLAMA_URL."
    )
  }

  try {
    return await moderate(
      {
        url: url || "http://127.0.0.1:11434",
        model: OLLAMA_MODEL,
        signal,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      },
      question,
      turns
    )
  } catch (error) {
    if (error instanceof OllamaError) {
      throw new DebateError("ollama", error.code, error.message)
    }
    throw error
  }
}
