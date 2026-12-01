// Protege Ollama cuando se abre a internet con un túnel: npm run ollama:proxy
// Ollama no pide contraseña. Este proxy exige un token y solo permite
// POST /api/generate, así que nadie puede descargar ni borrar modelos.
import { createHash, timingSafeEqual } from "node:crypto"
import http from "node:http"

const PORT = 11435
const MAX_BODY_BYTES = 200_000
const token = process.env.OLLAMA_TOKEN ?? ""

if (token.length < 32) {
  console.error("Falta OLLAMA_TOKEN en .env.local (mínimo 32 caracteres).")
  process.exit(1)
}

// Se comparan los hash porque timingSafeEqual exige la misma longitud.
const hash = (value) => createHash("sha256").update(value).digest()
const expected = hash(`Bearer ${token}`)

function sendError(response, status, error) {
  if (response.headersSent) return response.destroy()
  response.writeHead(status, { "Content-Type": "application/json" })
  response.end(JSON.stringify({ error }))
}

const server = http.createServer((request, response) => {
  if (!timingSafeEqual(hash(request.headers.authorization ?? ""), expected)) {
    console.log("401: token incorrecto")
    return sendError(response, 401, "unauthorized")
  }
  if (request.method !== "POST" || request.url !== "/api/generate") {
    console.log("403: ruta no permitida")
    return sendError(response, 403, "forbidden")
  }

  const chunks = []
  let size = 0
  request.on("data", (chunk) => {
    size += chunk.length
    if (size <= MAX_BODY_BYTES) chunks.push(chunk)
  })
  request.on("end", () => {
    if (size > MAX_BODY_BYTES) return sendError(response, 413, "too_large")

    const body = Buffer.concat(chunks)
    const upstream = http.request(
      {
        host: "127.0.0.1",
        port: 11434,
        path: "/api/generate",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": body.length,
        },
      },
      (result) => {
        console.log(`${result.statusCode}: respuesta de Ollama`)
        response.writeHead(result.statusCode ?? 502, {
          "Content-Type":
            result.headers["content-type"] ?? "application/x-ndjson",
        })
        result.on("error", () => response.destroy())
        result.pipe(response)
      }
    )
    upstream.on("error", () => {
      if (response.destroyed) return
      console.log("503: Ollama no está disponible")
      sendError(response, 503, "ollama_unavailable")
    })
    // Si se cancela la petición, Ollama también deja de generar.
    response.on("close", () => upstream.destroy())
    upstream.end(body)
  })
})

// Solo escucha en este equipo: desde fuera se entra por el túnel.
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Proxy de Ollama en http://127.0.0.1:${PORT}`)
})
