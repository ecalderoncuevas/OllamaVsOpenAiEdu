import type { Turn } from "@/lib/debate"
import { MODERATOR_TIMEOUT_MS, moderate } from "@/lib/moderator"
import { DEFAULT_OLLAMA_MODEL, OllamaError } from "@/lib/ollama"

// Next sustituye estas variables al compilar, así que hay que escribirlas
// enteras. Son públicas: no pueden contener claves.
const OLLAMA_URL =
  process.env.NEXT_PUBLIC_OLLAMA_URL || "http://localhost:11434"
const OLLAMA_MODEL =
  process.env.NEXT_PUBLIC_OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL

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

// El navegador llama a Ollama directamente, sin pasar por el servidor.
export async function moderateInBrowser(
  question: string,
  turns: Turn[],
  signal: AbortSignal
) {
  const timeout = AbortSignal.timeout(MODERATOR_TIMEOUT_MS)

  try {
    return await moderate(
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
      // El navegador no dice cuál de estas causas es.
      throw new Error(
        `No se pudo conectar con Ollama en ${OLLAMA_URL}. Comprueba que está abierto, que OLLAMA_ORIGINS incluye ${window.location.origin} y que has permitido el acceso a la red local en el navegador.`
      )
    }
    throw error
  }
}
