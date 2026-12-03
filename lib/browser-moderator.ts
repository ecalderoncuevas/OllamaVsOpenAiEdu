import type { Moderation, Turn } from "@/lib/debate"
import { generateModeration, MODERATOR_TIMEOUT_MS } from "@/lib/moderator"
import {
  DEFAULT_OLLAMA_MODEL,
  getMissingModelMessage,
  OllamaError,
} from "@/lib/ollama"

// "localhost" es el equipo de quien abre la web: cada persona usa su Ollama.
// Next sustituye estas variables al compilar, así que hay que escribirlas
// enteras. Son públicas: no pueden contener claves.
const OLLAMA_URL =
  process.env.NEXT_PUBLIC_OLLAMA_URL || "http://localhost:11434"
export const OLLAMA_MODEL =
  process.env.NEXT_PUBLIC_OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL

// Incluye el tiempo para aceptar el permiso del navegador.
const CHECK_TIMEOUT_MS = 60_000

function isLoopback(hostname: string) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(hostname)
}

// Chrome y Edge piden permiso para que una web pública acceda a este equipo, y
// esta opción les indica el destino. Los navegadores que no la conocen la
// ignoran; si no admiten el valor "loopback", se omite.
function getFetchOptions(): RequestInit {
  const { hostname } = new URL(OLLAMA_URL)
  if (!isLoopback(hostname) || isLoopback(window.location.hostname)) return {}

  const options = { targetAddressSpace: "loopback" } as RequestInit
  try {
    new Request(OLLAMA_URL, options)
    return options
  } catch {
    return {}
  }
}

// El navegador no dice cuál de estas causas es.
function getConnectionError() {
  return new Error(
    `No se pudo conectar con Ollama en ${OLLAMA_URL}. Comprueba que está abierto, que permite esta web y que has aceptado el permiso del navegador. Tienes los pasos en «Cómo usar tu Ollama».`
  )
}

// Ollama responde, pero no tiene el modelo descargado.
export class ModeloNoEncontrado extends Error {}

// Comprueba la conexión, el permiso y el modelo sin generar ningún texto.
export async function checkOllama() {
  let response: Response
  try {
    response = await fetch(new URL("/api/tags", OLLAMA_URL), {
      ...getFetchOptions(),
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    })
  } catch {
    throw getConnectionError()
  }
  if (!response.ok) throw getConnectionError()

  const data = (await response.json().catch(() => null)) as {
    models?: { name?: string }[]
  } | null
  const model = OLLAMA_MODEL.includes(":")
    ? OLLAMA_MODEL
    : `${OLLAMA_MODEL}:latest`

  if (!data?.models?.some(({ name }) => name === model)) {
    throw new ModeloNoEncontrado(getMissingModelMessage(OLLAMA_MODEL))
  }
}

// El servidor valida la respuesta de DeepSeek (la expresión incluida) y añade
// el modelo y la personalidad, igual que con OpenAI y Mistral.
async function validateOnServer(
  content: string,
  signal: AbortSignal
): Promise<Moderation> {
  const response = await fetch("/api/moderacion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
    signal,
  })
  const data = (await response.json().catch(() => null)) as
    { moderation: Moderation } | { error: { message: string } } | null

  if (data && "moderation" in data) return data.moderation
  throw new Error(
    data?.error.message ??
      `El servidor ha devuelto un error ${response.status}.`
  )
}

// El navegador llama a Ollama directamente y después manda la respuesta al
// servidor para que la valide.
export async function moderateInBrowser(
  question: string,
  turns: Turn[],
  signal: AbortSignal
) {
  const timeout = AbortSignal.timeout(MODERATOR_TIMEOUT_MS)

  let content: string
  try {
    content = await generateModeration(
      {
        url: OLLAMA_URL,
        model: OLLAMA_MODEL,
        signal: AbortSignal.any([signal, timeout]),
        fetchOptions: getFetchOptions(),
      },
      question,
      turns
    )
  } catch (error) {
    if (timeout.aborted && !signal.aborted) {
      throw new Error("Ollama ha tardado demasiado en responder.")
    }
    if (error instanceof OllamaError && error.code === "unavailable") {
      throw getConnectionError()
    }
    throw error
  }

  return validateOnServer(content, signal)
}
