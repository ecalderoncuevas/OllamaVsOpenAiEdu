import { MAX_MODERATION_LENGTH, parseModeration } from "@/lib/moderator"
import { OllamaError } from "@/lib/ollama"

// En Vercel, DeepSeek se ejecuta en el Ollama de quien abre la web, así que el
// navegador manda aquí la respuesta en bruto. El servidor la valida igual que
// los turnos de OpenAI y Mistral: comprueba la expresión (si falta o no existe,
// "idle", sin perder el texto) y añade el modelo y la personalidad.
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  const content =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>).content
      : undefined

  if (typeof content !== "string" || !content.trim()) {
    return Response.json(
      { error: { message: "Falta la respuesta de DeepSeek." } },
      { status: 400 }
    )
  }
  if (content.length > MAX_MODERATION_LENGTH) {
    return Response.json(
      { error: { message: "La respuesta de DeepSeek es demasiado larga." } },
      { status: 400 }
    )
  }

  try {
    const moderation = parseModeration(content)
    console.info(`[moderacion] DeepSeek expresion=${moderation.expresion}`)
    return Response.json({ moderation })
  } catch (error) {
    const message =
      error instanceof OllamaError
        ? error.message
        : "No se pudo validar la síntesis de DeepSeek."
    return Response.json({ error: { message } }, { status: 502 })
  }
}
