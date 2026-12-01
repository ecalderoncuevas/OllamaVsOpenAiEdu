// Arranca Ollama con la carpeta de modelos correcta: npm run ollama
import { spawn } from "node:child_process"
import { existsSync } from "node:fs"

const DEFAULT_EXE = "D:\\Ollama\\ollama.exe"
const DEFAULT_MODELS = "D:\\Ollama\\Models"

const env = { ...process.env }
// Ollama no necesita las claves de la app.
for (const key of ["OPENAI_API_KEY", "MISTRAL_API_KEY", "OLLAMA_TOKEN"]) {
  delete env[key]
}
if (!env.OLLAMA_MODELS && existsSync(DEFAULT_MODELS)) {
  env.OLLAMA_MODELS = DEFAULT_MODELS
}

console.log(`Modelos: ${env.OLLAMA_MODELS ?? "carpeta por defecto"}`)
console.log(`Webs permitidas: ${env.OLLAMA_ORIGINS || "solo las locales"}`)

const exe = existsSync(DEFAULT_EXE) ? DEFAULT_EXE : "ollama"
const child = spawn(exe, ["serve"], { env, stdio: "inherit" })

child.on("error", () => {
  console.error("No se pudo abrir Ollama. Comprueba que está instalado.")
  process.exitCode = 1
})
child.on("exit", (code) => {
  process.exitCode = code ?? 1
})
