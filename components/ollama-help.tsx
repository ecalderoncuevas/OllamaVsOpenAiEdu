"use client"

import * as React from "react"

import {
  TEXTO_OLLAMA,
  useEscritorio,
  type EstadoOllama,
} from "@/components/contexto-escritorio"
import { VentanaDialogo } from "@/components/ventana"
import { checkOllama, OLLAMA_MODEL } from "@/lib/browser-moderator"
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

// Estado de la conexión con el Ollama de este equipo. Lo comparten la barra de
// menús y la barra de estado de la tarjeta.
export function useOllama() {
  const [estado, setEstado] = React.useState<EstadoOllama>("sin-comprobar")
  const [mensaje, setMensaje] = React.useState<string | null>(null)

  const comprobar = React.useCallback(async () => {
    setEstado("comprobando")
    setMensaje("Si el navegador pide permiso, acéptalo.")

    try {
      await checkOllama()
      setEstado("conectado")
      setMensaje(`Todo listo: tu Ollama responde y tiene ${OLLAMA_MODEL}.`)
    } catch (error) {
      setEstado("error")
      setMensaje(
        error instanceof Error
          ? error.message
          : "No se pudo comprobar tu Ollama."
      )
    }
  }, [])

  return { estado, mensaje, comprobar }
}

function Command({ children }: { children: string }) {
  return (
    <pre className="my-2 overflow-x-auto rounded-xl px-4 py-3 font-mono text-xs shadow-hundido">
      <code>{children}</code>
    </pre>
  )
}

function Steps({ origin }: { origin: string }) {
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
        mi Ollama». Si el navegador pide acceso a la red local o a este
        dispositivo, acéptalo.
      </li>
    </ol>
  )
}

// Ventana con los pasos para que cualquier persona use su propio Ollama. Se
// abre desde la barra de estado, el menú Ayuda, el Dock y "Mi equipo".
export function DialogoOllama({ ref }: { ref: React.Ref<HTMLDialogElement> }) {
  const origin = useOrigin()
  const { ollama } = useEscritorio()
  return (
    <VentanaDialogo ref={ref} id="ayuda-ollama" titulo="Cómo usar tu Ollama">
      <div className="max-h-[60dvh] overflow-y-auto px-5 py-4">
        <p className="mb-3 text-sm">
          DeepSeek modera con el Ollama de tu propio equipo. Sigue estos pasos
          una vez:
        </p>
        <Steps origin={origin} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 px-5 pt-2 pb-4">
        <p
          role="status"
          className={cn(
            "mr-auto font-mono text-xs",
            ollama.estado === "conectado" && "font-semibold text-openai",
            ollama.estado === "error" && "font-semibold text-mistral"
          )}
        >
          {TEXTO_OLLAMA[ollama.estado]}
        </p>
        <button
          type="button"
          className="boton"
          disabled={ollama.estado === "comprobando"}
          onClick={ollama.comprobar}
        >
          Comprobar mi Ollama
        </button>
        <form method="dialog">
          <button className="boton boton-principal">Cerrar</button>
        </form>
      </div>
    </VentanaDialogo>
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

// Barra de estado de la tarjeta, abajo, como en MSN.
export function BarraEstado() {
  const { ollama, abrirAyuda } = useEscritorio()
  const { estado, mensaje } = ollama

  return (
    <section
      aria-label="Estado de Ollama"
      className="border-t border-linea px-3 py-1.5 font-mono text-xs text-texto-suave md:px-4"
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
          <span className="hidden sm:inline">· DeepSeek {OLLAMA_MODEL}</span>
        </p>
        <span className="flex-1" />
        <button type="button" onClick={abrirAyuda} className="enlace">
          Cómo usar tu Ollama
        </button>
        <button
          type="button"
          disabled={estado === "comprobando"}
          onClick={ollama.comprobar}
          className="enlace disabled:opacity-60"
        >
          Comprobar mi Ollama
        </button>
      </div>

      {mensaje && (
        <p
          role={estado === "error" ? "alert" : undefined}
          className={cn(
            "pb-1 font-sans text-sm",
            estado === "error" ? "text-mistral" : "text-texto"
          )}
        >
          {mensaje}
        </p>
      )}
    </section>
  )
}
