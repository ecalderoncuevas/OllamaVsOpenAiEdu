// Hace una petición de prueba a /api/debate y muestra la respuesta completa.
// Uso: node scripts/probar.mjs <prueba> [dirección]
// Ejemplo: node scripts/probar.mjs debate https://tu-app.vercel.app
const question = "¿Debería el Estado limitar el precio de los alquileres?"

const TESTS = {
  debate: {
    question,
    profiles: { openai: "progresista", mistral: "conservadora" },
  },
  // Igual que "debate": solo cambia el perfil de Mistral.
  perfil: {
    question,
    profiles: { openai: "progresista", mistral: "ecologista" },
  },
  "pregunta-vacia": {
    question: "   ",
    profiles: { openai: "progresista", mistral: "conservadora" },
  },
  "perfil-desconocido": {
    question,
    profiles: { openai: "progresista", mistral: "pirata" },
  },
}

const [name, baseUrl = "http://localhost:3000"] = process.argv.slice(2)

if (!name || !Object.hasOwn(TESTS, name)) {
  console.error(`Elige una prueba: ${Object.keys(TESTS).join(", ")}`)
  process.exit(1)
}

const body = JSON.stringify(TESTS[name], null, 2)
console.log(`POST ${baseUrl}/api/debate\n${body}\n`)

const start = Date.now()
try {
  const response = await fetch(new URL("/api/debate", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  })
  const text = await response.text()
  const seconds = ((Date.now() - start) / 1000).toFixed(1)
  console.log(`HTTP ${response.status} en ${seconds} s`)

  try {
    console.log(JSON.stringify(JSON.parse(text), null, 2))
  } catch {
    console.log(text.slice(0, 500))
  }
} catch {
  console.error(`No se pudo conectar con ${baseUrl}. ¿Está la app en marcha?`)
  process.exitCode = 1
}
