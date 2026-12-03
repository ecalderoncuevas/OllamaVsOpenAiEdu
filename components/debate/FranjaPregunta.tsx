"use client"

/**
 * Franja fina con la pregunta del debate (sustituye a la ventanita "Pregunta del debate").
 * Una línea; si la pregunta no cabe se corta con "…" y el botón "Ver" la muestra entera.
 * En una ventana ancha va sticky arriba de la zona de mensajes: siempre se localiza (rúbrica).
 */

import { useEffect, useRef, useState } from "react"

import estilos from "./debate-v3.module.css"

interface Props {
  pregunta: string
}

export default function FranjaPregunta({ pregunta }: Props) {
  const [abierta, setAbierta] = useState(false)
  const [cortada, setCortada] = useState(false)
  const textoRef = useRef<HTMLParagraphElement>(null)

  // "Ver" solo sale si de verdad no cabe (depende del ancho de la ventana).
  useEffect(() => {
    const texto = textoRef.current
    if (!texto) return
    const medir = () => setCortada(texto.scrollWidth > texto.clientWidth + 1)
    const observador = new ResizeObserver(medir)
    observador.observe(texto)
    return () => observador.disconnect()
  }, [pregunta])

  if (!pregunta) return null

  return (
    <div className={estilos.franja}>
      <span className={estilos.franjaEtiqueta}>PREGUNTA</span>
      <p
        ref={textoRef}
        className={`${estilos.franjaTexto} ${abierta ? estilos.franjaAbierta : ""}`}
        title={pregunta}
      >
        {pregunta}
      </p>
      {(cortada || abierta) && (
        <button
          type="button"
          className={estilos.franjaBoton}
          aria-expanded={abierta}
          onClick={() => setAbierta((v) => !v)}
        >
          {abierta ? "Ocultar" : "Ver"}
        </button>
      )}
    </div>
  )
}
