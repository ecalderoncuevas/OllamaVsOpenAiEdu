"use client"

import * as React from "react"

import {
  TEXTO_OLLAMA,
  useEscritorio,
  type EstadoOllama,
} from "@/components/contexto-escritorio"
import {
  checkOllama,
  ModeloNoEncontrado,
  OLLAMA_MODEL,
} from "@/lib/browser-moderator"
import { conReloj } from "@/lib/cargando"
import { cn } from "@/lib/utils"

const subscribe = () => () => {}

// En el servidor no existe window: la dirección se conoce al abrir la página.
function useOrigin() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => ""
  )
}

// Estado de la conexión con el Ollama de este equipo. Lo comparten la bandeja
// de la barra de tareas, la ventana "Comprobar Ollama" y la línea de estado de
// la mesa de debate.
export function useOllama() {
  const [estado, setEstado] = React.useState<EstadoOllama>("sin-comprobar")
  const [mensaje, setMensaje] = React.useState<string | null>(null)
  // Comprobaciones fallidas: cada una vuelve a sacar el bocadillo de la bandeja.
  const [fallos, setFallos] = React.useState(0)

  const comprobar = React.useCallback(async () => {
    setEstado("comprobando")
    setMensaje("Si el navegador pide permiso, acéptalo.")

    try {
      await conReloj(checkOllama())
      setEstado("conectado")
      setMensaje(`Todo listo: tu Ollama responde y tiene ${OLLAMA_MODEL}.`)
    } catch (error) {
      setEstado(error instanceof ModeloNoEncontrado ? "sin-modelo" : "error")
      setFallos((n) => n + 1)
      setMensaje(
        error instanceof Error
          ? error.message
          : "No se pudo comprobar tu Ollama."
      )
    }
  }, [])

  return { estado, mensaje, fallos, comprobar }
}

function Command({ children }: { children: string }) {
  return (
    <pre className="my-2 overflow-x-auto rounded-xl px-4 py-3 font-mono text-[11px] shadow-hundido">
      <code>{children}</code>
    </pre>
  )
}

// Los pasos para que cualquier persona use su propio Ollama.
export function PasosOllama() {
  const origin = useOrigin()
  return (
    <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
      <li>
        Instala{" "}
        <a
          href="https://ollama.com/download"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-deepseek underline"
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
        ahora» en la ventana «Comprobar Ollama». Si el navegador pide acceso a
        la red local o a este dispositivo, acéptalo.
      </li>
    </ol>
  )
}

// Punto de color del estado de Ollama.
export function PuntoOllama({ estado }: { estado: EstadoOllama }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-2 shrink-0 rounded-full",
        estado === "conectado" && "bg-openai",
        estado !== "conectado" && "bg-mistral",
        estado === "comprobando" && "animate-pulse"
      )}
    />
  )
}

// Línea de estado de la mesa de debate, abajo, como en MSN. Los enlaces abren
// sus ventanas.
export function BarraEstado() {
  const { ollama, abrir } = useEscritorio()
  const { estado } = ollama

  return (
    <section
      aria-label="Estado de Ollama"
      className="border-t border-linea px-3 py-1.5 font-mono text-[11px] text-texto-suave @min-[760px]:px-4"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5">
        <p role="status" className="flex items-center gap-1.5">
          <PuntoOllama estado={estado} />
          <span
            className={cn(
              "font-semibold",
              estado === "conectado" ? "text-openai" : "text-mistral"
            )}
          >
            {TEXTO_OLLAMA[estado]}
          </span>
          <span className="@max-[480px]:hidden">· {OLLAMA_MODEL}</span>
        </p>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => abrir("manual")}
          className="enlace"
        >
          Cómo usar tu Ollama
        </button>
        <button
          type="button"
          onClick={() => abrir("comprobar")}
          className="enlace"
        >
          Comprobar mi Ollama
        </button>
      </div>
    </section>
  )
}
