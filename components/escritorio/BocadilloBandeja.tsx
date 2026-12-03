"use client"

/**
 * Bocadillo de aviso de la bandeja, estilo Windows XP (el "globo" amarillo que sale de la esquina).
 *
 * Aparece si Ollama NO está listo:
 *  - 2 s después de cargar la página (si está sin comprobar o falla)
 *  - y cada vez que una comprobación falla.
 * Se oculta solo a los 12 s, con la ✕, o al hacer clic (que abre la ventana "Comprobar Ollama").
 * Si se cierra con la ✕, no vuelve a salir al cargar en esta sesión (sí si falla una comprobación).
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react"

import estilos from "./bocadillo-bandeja.module.css"

export type EstadoBocadillo =
  "sin-comprobar" | "conectado" | "desconectado" | "sin-modelo"

interface Props {
  estadoOllama: EstadoBocadillo
  /** Sube (+1) cada vez que una comprobación falla, para volver a mostrar el aviso */
  fallos: number
  /** Abre la ventana "Comprobar Ollama" */
  abrirComprobar: () => void
  /** id del indicador de Ollama de la bandeja: el pico apunta a su centro */
  idIndicador: string
}

const DURACION_MS = 12000
const CLAVE_SESION = "bocadilloOllamaCerrado"

export default function BocadilloBandeja({
  estadoOllama,
  fallos,
  abrirComprobar,
  idIndicador,
}: Props) {
  const [visible, setVisible] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Al cargar: si no está conectado y no se cerró antes en esta sesión
  useEffect(() => {
    if (estadoOllama === "conectado") return
    let cerradoAntes = false
    try {
      cerradoAntes = sessionStorage.getItem(CLAVE_SESION) === "si"
    } catch {}
    if (cerradoAntes) return
    const t = setTimeout(() => setVisible(true), 2000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Cada vez que falla una comprobación
  const [fallosVistos, setFallosVistos] = useState(fallos)
  if (fallos !== fallosVistos) {
    setFallosVistos(fallos)
    if (fallos > 0) setVisible(true)
  }

  // Si se conecta, fuera
  if (visible && estadoOllama === "conectado") setVisible(false)

  // Se oculta solo
  useEffect(() => {
    if (!visible) return
    const t = setTimeout(() => setVisible(false), DURACION_MS)
    return () => clearTimeout(t)
  }, [visible, fallos])

  // El pico apunta al punto de Ollama de la bandeja (si se ve: en el móvil no).
  useLayoutEffect(() => {
    const globo = ref.current
    if (!visible || !globo) return
    const colocar = () => {
      const punto = document.getElementById(idIndicador)
      const caja = punto?.getBoundingClientRect()
      const sinPico = !caja || caja.width === 0
      globo.dataset.pico = sinPico ? "no" : "si"
      if (sinPico) return
      const derechaGlobo = globo.getBoundingClientRect().right
      const centro = caja.left + caja.width / 2
      // El vértice del pico es su esquina inferior derecha (y el globo
      // tiene 1 px de borde).
      globo.style.setProperty(
        "--pico-derecha",
        `${Math.max(8, derechaGlobo - centro - 1)}px`
      )
    }
    colocar()
    window.addEventListener("resize", colocar)
    return () => window.removeEventListener("resize", colocar)
  }, [visible, idIndicador])

  function cerrar() {
    setVisible(false)
    try {
      sessionStorage.setItem(CLAVE_SESION, "si")
    } catch {}
  }

  if (!visible) return null

  const sinModelo = estadoOllama === "sin-modelo"

  return (
    <div ref={ref} className={estilos.bocadillo} role="status">
      <div className={estilos.cabecera}>
        <span className={estilos.icono} aria-hidden="true">
          !
        </span>
        <strong className={estilos.titulo}>
          {sinModelo
            ? "A tu Ollama le falta el modelo"
            : "Ollama no está conectado"}
        </strong>
        <button
          type="button"
          className={estilos.cerrar}
          aria-label="Cerrar aviso"
          title="Cerrar"
          onClick={cerrar}
        >
          ✕
        </button>
      </div>
      <button
        type="button"
        className={estilos.cuerpo}
        onClick={() => {
          setVisible(false)
          abrirComprobar()
        }}
      >
        {sinModelo
          ? "DeepSeek necesita ese modelo para moderar. Haz clic aquí para ver cómo descargarlo."
          : "DeepSeek necesita el Ollama de tu equipo para moderar. Haz clic aquí para comprobarlo."}
      </button>
    </div>
  )
}
