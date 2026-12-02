import "server-only"

import {
  removeOwnLabel,
  ROUNDS,
  SPEAKER_ORDER,
  SPEAKERS,
  toChatMessages,
  type Moderation,
  type Profiles,
  type SpeakerId,
  type Turn,
} from "@/lib/debate"
import { leerIntervencion } from "@/lib/expresiones"
import { MODERATOR_TIMEOUT_MS } from "@/lib/moderator"
import { DebateError } from "@/lib/server/errors"
import { askMistral, MISTRAL_MODEL } from "@/lib/server/mistral"
import { askModerator, OLLAMA_MODEL } from "@/lib/server/ollama"
import { askOpenAI, OPENAI_MODEL } from "@/lib/server/openai"
import { getInstructions } from "@/lib/server/personalities"

// Peor caso: 4 turnos x 30 s + 150 s de la moderadora = 270 s. Tiene que ser
// menos que maxDuration (300 s) en app/api/debate/route.ts.
const TURN_TIMEOUT_MS = 30_000

const PROVIDERS = {
  openai: { ask: askOpenAI, model: OPENAI_MODEL, key: "OPENAI_API_KEY" },
  mistral: { ask: askMistral, model: MISTRAL_MODEL, key: "MISTRAL_API_KEY" },
} as const satisfies Record<SpeakerId, object>

const SERVICE_NAMES = {
  openai: "OpenAI",
  mistral: "Mistral",
  ollama: "DeepSeek (Ollama)",
} as const

export function log(requestId: string, message: string) {
  console.info(`[debate ${requestId}] ${message}`)
}

// Hace una llamada con tiempo máximo y la registra. El registro no incluye
// claves, instrucciones, preguntas ni respuestas.
async function callModel<T>(
  requestId: string,
  service: keyof typeof SERVICE_NAMES,
  detail: string,
  timeoutMs: number,
  clientSignal: AbortSignal,
  call: (signal: AbortSignal) => Promise<T>
) {
  const name = SERVICE_NAMES[service]
  const timeout = AbortSignal.timeout(timeoutMs)
  const start = Date.now()
  log(requestId, `-> ${name} | ${detail}`)

  try {
    const result = await call(AbortSignal.any([clientSignal, timeout]))
    log(requestId, `<- ${name} | OK en ${Date.now() - start} ms`)
    return result
  } catch (cause) {
    const error =
      timeout.aborted && !clientSignal.aborted
        ? new DebateError(
            service,
            "timeout",
            `${name} ha superado el tiempo máximo de ${timeoutMs / 1000} segundos.`
          )
        : cause

    let code = "internal_error"
    if (clientSignal.aborted) code = "cancelada por el usuario"
    else if (error instanceof DebateError) code = error.code
    log(requestId, `<- ${name} | ERROR: ${code}, en ${Date.now() - start} ms`)
    throw error
  }
}

// Comprueba las dos claves antes de gastar saldo en la primera llamada.
function checkKeys() {
  for (const speaker of SPEAKER_ORDER) {
    const { key } = PROVIDERS[speaker]
    if (!process.env[key]) {
      throw new DebateError(
        speaker,
        "not_configured",
        `Falta configurar ${key} en el servidor.`
      )
    }
  }
}

// El modelo solo aporta "texto" y "expresion". El servidor comprueba que la
// expresión está en el catálogo (si no, "idle", sin perder el texto) y añade
// qué modelo ha hablado y con qué personalidad.
function buildTurn(
  requestId: string,
  modelo: SpeakerId,
  personalidad: Profiles[SpeakerId],
  ronda: number,
  answer: string
): Turn {
  const { texto, expresion } = leerIntervencion(answer)
  log(
    requestId,
    `   ${SPEAKERS[modelo].name} ronda=${ronda} expresion=${expresion}`
  )
  return {
    modelo,
    personalidad,
    texto: removeOwnLabel(texto, modelo),
    expresion,
    ronda,
  }
}

// Añade cada turno a "turns" en cuanto termina. Así, si algo falla después, la
// ruta puede devolver lo que ya se ha generado.
export async function runDebate(
  requestId: string,
  question: string,
  profiles: Profiles,
  turns: Turn[],
  clientSignal: AbortSignal
): Promise<Moderation> {
  checkKeys()

  for (let round = 1; round <= ROUNDS; round++) {
    for (const speaker of SPEAKER_ORDER) {
      const { ask, model } = PROVIDERS[speaker]
      const profile = profiles[speaker]

      const answer = await callModel(
        requestId,
        speaker,
        `modelo=${model} perfil=${profile} ronda=${round}`,
        TURN_TIMEOUT_MS,
        clientSignal,
        (signal) =>
          ask(
            getInstructions(speaker, profiles),
            toChatMessages(question, turns, speaker),
            signal
          )
      )

      turns.push(buildTurn(requestId, speaker, profile, round, answer))
    }
  }

  return callModel(
    requestId,
    "ollama",
    `modelo=${OLLAMA_MODEL} moderadora`,
    MODERATOR_TIMEOUT_MS,
    clientSignal,
    (signal) => askModerator(question, turns, signal)
  )
}
