"use client"

import * as React from "react"

export type EstadoOllama =
  "sin-comprobar" | "comprobando" | "conectado" | "error"

export const TEXTO_OLLAMA: Record<EstadoOllama, string> = {
  "sin-comprobar": "Ollama sin comprobar",
  comprobando: "Comprobando Ollama…",
  conectado: "Ollama conectado",
  error: "Ollama no responde",
}

// Lo que comparten la barra de menús, el Dock, los iconos del escritorio y la
// tarjeta de chat.
export type Escritorio = {
  prueba: boolean
  ollama: {
    estado: EstadoOllama
    mensaje: string | null
    comprobar: () => void
  }
  abrirAyuda: () => void
  abrirLeyenda: () => void
  // Borra el debate actual (o sale del modo prueba).
  nuevoDebate: () => void
}

export const EVENTO_NUEVO_DEBATE = "mesa:nuevo-debate"

export const ContextoEscritorio = React.createContext<Escritorio | null>(null)

export function useEscritorio() {
  const escritorio = React.use(ContextoEscritorio)
  if (!escritorio) throw new Error("Falta <Escritorio> alrededor de la mesa.")
  return escritorio
}

const nada = () => () => {}

// true solo en el navegador, después de hidratar.
export function useMontado() {
  return React.useSyncExternalStore(
    nada,
    () => true,
    () => false
  )
}
