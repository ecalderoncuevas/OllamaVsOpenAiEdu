"use client"

/**
 * Cuadro de confirmación estilo Windows XP ("¿Seguro que quieres…?  [Sí] [No]").
 * Se pinta DENTRO de la ventana (tapa su contenido), no como ventana nueva.
 * El foco va al botón "No" (la opción segura), Tab no sale del cuadro y Esc
 * cancela. Al cerrarse, el foco vuelve a donde estaba.
 */

import { useEffect, useId, useRef } from "react"

import estilos from "./historial.module.css"

interface Props {
  titulo: string
  mensaje: string
  textoSi?: string
  textoNo?: string
  alAceptar: () => void
  alCancelar: () => void
}

export default function ConfirmacionXP({
  titulo,
  mensaje,
  textoSi = "Sí",
  textoNo = "No",
  alAceptar,
  alCancelar,
}: Props) {
  const id = useId()
  const botonSi = useRef<HTMLButtonElement>(null)
  const botonNo = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const antes = document.activeElement
    botonNo.current?.focus()
    return () => {
      if (antes instanceof HTMLElement && antes.isConnected) antes.focus()
    }
  }, [])

  function alTeclear(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      alCancelar()
    } else if (e.key === "Tab") {
      // Solo hay dos botones: Tab salta de uno a otro.
      e.preventDefault()
      const otro =
        document.activeElement === botonNo.current ? botonSi : botonNo
      otro.current?.focus()
    }
  }

  return (
    <div className={estilos.velo} onKeyDown={alTeclear}>
      <div
        className={estilos.confirmacion}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-mensaje`}
      >
        <div className={estilos.confirmacionTitulo} id={`${id}-titulo`}>
          {titulo}
        </div>
        <div className={estilos.confirmacionCuerpo}>
          <span className={estilos.confirmacionIcono} aria-hidden="true">
            !
          </span>
          <p id={`${id}-mensaje`}>{mensaje}</p>
        </div>
        <div className={estilos.confirmacionBotones}>
          <button
            ref={botonSi}
            type="button"
            className={estilos.botonXP}
            onClick={alAceptar}
          >
            {textoSi}
          </button>
          <button
            ref={botonNo}
            type="button"
            className={estilos.botonXP}
            onClick={alCancelar}
          >
            {textoNo}
          </button>
        </div>
      </div>
    </div>
  )
}
