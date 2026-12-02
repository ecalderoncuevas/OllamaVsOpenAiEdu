// Hace una petición de prueba a la API y muestra la respuesta completa.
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
  // Validación de la expresión en el servidor: "feliz" no está en el catálogo,
  // así que debe llegar "idle" con el texto intacto. No gasta saldo.
  "expresion-invalida": {
    path: "/api/moderacion",
    content: JSON.stringify({
      texto: "Este cierre trae una expresión que no existe.",
      agreements: ["Las dos partes quieren calles más seguras."],
      disagreements: [
        "OpenAI defiende limitar los coches, mientras que Mistral defiende hacerlo de forma gradual.",
      ],
      openQuestion: "¿Cómo se compensa al comercio de barrio?",
      expresion: "feliz",
    }),
  },
}

const [name, baseUrl = "http://localhost:3000"] = process.argv.slice(2)

if (!name || !Object.hasOwn(TESTS, name)) {
  console.error(`Elige una prueba: ${Object.keys(TESTS).join(", ")}`)
  process.exit(1)
}

const { path = "/api/debate", ...test } = TESTS[name]
const body = JSON.stringify(test, null, 2)
console.log(`POST ${baseUrl}${path}\n${body}\n`)

const start = Date.now()
try {
  const response = await fetch(new URL(path, baseUrl), {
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
