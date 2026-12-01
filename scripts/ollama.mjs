// Arranca Ollama con permiso para la web publicada: npm run ollama
import { spawn } from "node:child_process"
import { existsSync } from "node:fs"

// Si cambia el dominio de la web, hay que cambiarlo también aquí.
const WEB_URL = "https://ollama-vs-open-ai-edu.vercel.app"

// Instalación del ordenador de clase. En los demás se usa la normal.
const CLASS_EXE = "D:\\Ollama\\ollama.exe"
const CLASS_MODELS = "D:\\Ollama\\Models"

const env = { ...process.env }

// Se conservan las webs que ya estuvieran permitidas en este equipo.
env.OLLAMA_ORIGINS = [env.OLLAMA_ORIGINS, WEB_URL].filter(Boolean).join(",")

if (!env.OLLAMA_MODELS && existsSync(CLASS_MODELS)) {
  env.OLLAMA_MODELS = CLASS_MODELS
}

console.log(`Modelos: ${env.OLLAMA_MODELS ?? "carpeta por defecto"}`)
console.log(`Webs permitidas: ${env.OLLAMA_ORIGINS}`)

const exe = existsSync(CLASS_EXE) ? CLASS_EXE : "ollama"
const child = spawn(exe, ["serve"], { env, stdio: "inherit" })

child.on("error", () => {
  console.error("No se pudo abrir Ollama. Comprueba que está instalado.")
  process.exitCode = 1
})
child.on("exit", (code) => {
  process.exitCode = code ?? 1
})
