"use client"

/**
 * Texto de un turno.
 *  - animar = true  → aparece palabra a palabra con BlurText y avisa al terminar.
 *  - animar = false → texto completo (turnos anteriores, al pulsar Siguiente, movimiento reducido).
 *
 * Accesibilidad: el lector de pantalla lee SIEMPRE el texto completo una sola vez
 * (span oculto visualmente); la parte animada va con aria-hidden.
 */

import { useEffect } from "react"

import BlurText from "@/components/BlurText"

import estilos from "./debate-v3.module.css"

interface Props {
  texto: string
  animar: boolean
  alTerminar: () => void
  className?: string
}

export default function TextoTurno({
  texto,
  animar,
  alTerminar,
  className,
}: Props) {
  // Si el texto está vacío, BlurText no avisaría nunca: avisamos nosotros
  const vacio = texto.trim() === ""
  useEffect(() => {
    if (animar && vacio) alTerminar()
  }, [animar, vacio, alTerminar])

  if (vacio) return null

  return (
    <div className={`${estilos.texto} ${className ?? ""}`}>
      <span className={estilos.soloLector}>{texto}</span>

      <div aria-hidden="true">
        {animar ? (
          <BlurText
            text={texto}
            delay={45}
            stepDuration={0.22}
            onAnimationComplete={alTerminar}
            className={estilos.parrafo}
          />
        ) : (
          <p className={estilos.parrafo}>{texto}</p>
        )}
      </div>
    </div>
  )
}
