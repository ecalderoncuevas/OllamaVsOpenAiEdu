import type { ChatMessage } from "@/lib/chat"
import type { ProfileId } from "@/lib/profiles"

export const SPEAKERS = {
  openai: { name: "OpenAI" },
  mistral: { name: "Mistral" },
} as const

export type SpeakerId = keyof typeof SPEAKERS
export type Profiles = Record<SpeakerId, ProfileId>

// Orden de intervención en cada ronda.
export const SPEAKER_ORDER: SpeakerId[] = ["openai", "mistral"]

// Con dos rondas, cada parte puede responder a la otra. Si se cambia, hay que
// revisar los tiempos máximos de lib/server/debate.ts.
export const ROUNDS = 2

export const MAX_QUESTION_LENGTH = 500

export const DEFAULT_PROFILES: Profiles = {
  openai: "progresista",
  mistral: "conservadora",
}

export type Turn = {
  speaker: SpeakerId
  name: string
  profile: ProfileId
  model: string
  round: number
  text: string
}

export type Moderation = {
  moderator: "deepseek"
  model: string
  agreements: string[]
  disagreements: string[]
  openQuestion: string
}

// Parte del servicio que ha fallado.
export type Stage = "validation" | SpeakerId | "ollama" | "server"

export type ErrorCode =
  | "invalid_request"
  | "not_configured"
  | "unavailable"
  | "timeout"
  | "unauthorized"
  | "rate_limited"
  | "model_unavailable"
  | "provider_error"
  | "invalid_response"
  | "internal_error"

export type DebateSuccess = {
  requestId: string
  question: string
  profiles: Profiles
  turns: Turn[]
  moderation: Moderation
}

// Si falla un servicio, "turns" conserva las intervenciones ya terminadas.
export type DebateFailure = {
  requestId: string
  error: { stage: Stage; code: ErrorCode; message: string }
  turns: Turn[]
  moderation: null
}

// Convierte el debate al punto de vista de una de las partes: sus turnos son
// "assistant"; la pregunta y los turnos de la otra parte son "user". Los
// mensajes "user" seguidos se unen para que los roles se alternen.
export function toChatMessages(
  question: string,
  turns: Turn[],
  speaker: SpeakerId
): ChatMessage[] {
  const messages: ChatMessage[] = [
    { role: "user", content: `Pregunta del debate: ${question}` },
  ]

  for (const turn of turns) {
    if (turn.speaker === speaker) {
      messages.push({ role: "assistant", content: turn.text })
      continue
    }

    const content = `${turn.name}: ${turn.text}`
    const last = messages.at(-1)
    if (last?.role === "user") last.content += `\n\n${content}`
    else messages.push({ role: "user", content })
  }

  return messages
}

// A veces un modelo empieza con su propio nombre, aunque el prompt lo prohíbe.
export function removeOwnLabel(content: string, speaker: SpeakerId) {
  const text = content.trim()
  const label = `${SPEAKERS[speaker].name}:`
  return text.startsWith(label) ? text.slice(label.length).trimStart() : text
}
