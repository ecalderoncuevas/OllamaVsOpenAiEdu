"use client"

import * as React from "react"

import type { EstadoEscritorio, IdApp } from "@/lib/ventanas"

export type EstadoOllama =
  "sin-comprobar" | "comprobando" | "conectado" | "sin-modelo" | "error"

export const TEXTO_OLLAMA: Record<EstadoOllama, string> = {
  "sin-comprobar": "Ollama sin comprobar",
  comprobando: "Comprobando Ollama…",
  conectado: "Ollama conectado",
  "sin-modelo": "Falta el modelo en Ollama",
  error: "Ollama no responde",
}

// Lo que comparten las ventanas, la barra de tareas, el menú Inicio y los
// iconos del escritorio.
export type Escritorio = {
  estado: EstadoEscritorio
  activa: IdApp | null
  // Pantalla estrecha: una app a pantalla completa cada vez.
  movil: boolean
  abrir: (id: IdApp) => void
  cerrar: (id: IdApp) => void
  enfocar: (id: IdApp) => void
  minimizar: (id: IdApp) => void
  alternarMaximizar: (id: IdApp) => void
  mover: (id: IdApp, x: number, y: number) => void
  // Aviso "¿Empezar un debate nuevo?" del menú Inicio.
  pedirNuevoDebate: () => void
  // Opciones del menú Inicio para los cursores retro.
  cursor: {
    clasico: boolean
    alternarClasico: () => void
    rastro: boolean
    alternarRastro: () => void
  }
  ollama: {
    estado: EstadoOllama
    mensaje: string | null
    comprobar: () => void
  }
}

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

function suscribirConsulta(consulta: string) {
  return (avisar: () => void) => {
    const lista = window.matchMedia(consulta)
    lista.addEventListener("change", avisar)
    return () => lista.removeEventListener("change", avisar)
  }
}

// Una media query que se actualiza sola. En el servidor vale false.
export function useConsulta(consulta: string) {
  const suscribir = React.useMemo(() => suscribirConsulta(consulta), [consulta])
  return React.useSyncExternalStore(
    suscribir,
    () => window.matchMedia(consulta).matches,
    () => false
  )
}

export const CONSULTA_MOVIL = "(max-width: 767px)"

export function useMovimientoReducido() {
  return useConsulta("(prefers-reduced-motion: reduce)")
}
