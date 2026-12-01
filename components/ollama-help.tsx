"use client"

import * as React from "react"

import { ChatButton } from "@/components/chat-button"
import { checkOllama, OLLAMA_MODEL } from "@/lib/browser-moderator"

const subscribe = () => () => {}

// En el servidor no existe window: la dirección se conoce al abrir la página.
function useOrigin() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => ""
  )
}

function Command({ children }: { children: string }) {
  return (
    <pre className="my-2 overflow-x-auto rounded-xl px-4 py-3 font-mono text-xs shadow-neu-inset">
      <code>{children}</code>
    </pre>
  )
}

function Steps({ origin }: { origin: string }) {
  return (
    <ol className="mt-3 flex max-h-[40dvh] list-decimal flex-col gap-3 overflow-y-auto pr-2 pl-5">
      <li>
        Instala{" "}
        <a
          href="https://ollama.com/download"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Ollama
        </a>{" "}
        y descarga el modelo:
        <Command>{`ollama pull ${OLLAMA_MODEL}`}</Command>
      </li>
      <li>
        Da permiso a esta web, según tu sistema:
        <p className="mt-2 font-semibold">Windows (PowerShell)</p>
        <p>
          Cierra Ollama por completo, también desde su icono. Después, ejecuta
          esto y deja la terminal abierta:
        </p>
        <Command>{`$env:OLLAMA_ORIGINS="${origin}"\nollama serve`}</Command>
        <p className="font-semibold">macOS (Terminal)</p>
        <p>
          Cierra Ollama por completo, también desde su icono. Después, ejecuta
          esto y deja la terminal abierta:
        </p>
        <Command>{`OLLAMA_ORIGINS="${origin}" ollama serve`}</Command>
        <p className="font-semibold">Linux (Ollama como servicio)</p>
        <p>Abre la configuración del servicio:</p>
        <Command>sudo systemctl edit ollama.service</Command>
        <p>Añade estas líneas y guarda los cambios:</p>
        <Command>{`[Service]\nEnvironment="OLLAMA_ORIGINS=${origin}"`}</Command>
        <p>Después, reinicia Ollama:</p>
        <Command>
          {"sudo systemctl daemon-reload\nsudo systemctl restart ollama"}
        </Command>
      </li>
      <li>
        Abre esta web con Chrome o Edge en ese mismo equipo y pulsa «Comprobar
        mi Ollama». Si el navegador pide acceso a la red local o a este
        dispositivo, acéptalo.
      </li>
    </ol>
  )
}

// Ayuda para que cualquier persona pueda usar la web con su propio Ollama.
function OllamaHelp() {
  const origin = useOrigin()
  const stepsId = React.useId()
  const [isOpen, setIsOpen] = React.useState(false)
  const [isChecking, setIsChecking] = React.useState(false)
  const [message, setMessage] = React.useState<string | null>(null)

  async function check() {
    setIsChecking(true)
    setMessage("Comprobando. Si el navegador pide permiso, acéptalo...")

    try {
      await checkOllama()
      setMessage(`Todo listo: tu Ollama responde y tiene ${OLLAMA_MODEL}.`)
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "No se pudo comprobar tu Ollama."
      )
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <section aria-label="Tu Ollama" className="mb-4 px-2 text-sm">
      <div className="flex flex-wrap gap-3">
        <ChatButton
          aria-expanded={isOpen}
          aria-controls={stepsId}
          onClick={() => setIsOpen((current) => !current)}
          className="min-h-11 py-2"
        >
          Cómo usar tu Ollama
        </ChatButton>
        <ChatButton
          disabled={isChecking}
          onClick={() => void check()}
          className="min-h-11 py-2"
        >
          Comprobar mi Ollama
        </ChatButton>
      </div>

      <p role="status" className={message ? "mt-3 font-medium" : undefined}>
        {message}
      </p>

      <div id={stepsId}>{isOpen && <Steps origin={origin} />}</div>
    </section>
  )
}

export { OllamaHelp }
