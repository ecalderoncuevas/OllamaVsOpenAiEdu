/* eslint-disable @next/next/no-img-element -- imágenes decorativas de 32 px: next/image no aporta nada aquí */
"use client"

/**
 * Cursor retro con animaciones antiguas (estilo Windows 95/98).
 *
 *  - FLECHA  → cursor normal. Animación: estela del puntero (rastro de flechas que se desvanecen).
 *  - MANO    → encima de cualquier cosa clicable. Animación: al hacer clic salen los rayos y parpadean.
 *  - RELOJ   → mientras la app está cargando (html[data-cargando="true"]).
 *              Animación: la arena cae y el reloj se da la vuelta.
 *
 * Cómo funciona: los navegadores NO animan los cursores de CSS (`cursor: url()` es una imagen fija),
 * así que se oculta el cursor del sistema y se pinta un <div> que sigue al ratón.
 *
 * Solo se activa con ratón (hover + puntero fino) y SIN movimiento reducido.
 * En el resto de casos (móvil, táctil, movimiento reducido, cursor clásico desactivado) se usan
 * los cursores estáticos de styles/cursores.css.
 *
 * En los campos de texto se deja el cursor de texto del sistema (la "I"), para poder escribir y seleccionar.
 */

import { useEffect, useRef, useState } from "react"
import estilos from "./cursor-retro.module.css"

type Tipo = "flecha" | "mano" | "reloj" | "nativo"

interface Props {
  /** Estela de la flecha (opción "Rastro del puntero" del menú Inicio). */
  estela?: boolean
}

// Punto exacto que "hace clic" en cada imagen (en px dentro del lienzo de 32×32)
const HOTSPOT: Record<Exclude<Tipo, "nativo">, [number, number]> = {
  flecha: [0, 0], // punta de la flecha
  mano: [5, 3], // punta del dedo
  reloj: [6, 11], // centro del reloj
}

const SELECTOR_MANO = [
  "a[href]",
  "button:not(:disabled)",
  '[role="button"]',
  '[role="option"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="tab"]',
  '[role="combobox"]',
  "select",
  "summary",
  "label[for]",
  'input[type="checkbox"]',
  'input[type="radio"]',
  'input[type="submit"]',
  'input[type="button"]',
  '[data-cursor="mano"]',
].join(",")

const SELECTOR_TEXTO = [
  'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="range"])',
  "textarea",
  '[contenteditable="true"]',
].join(",")

const N_ESTELA = 4 // flechas fantasma de la estela
const SEPARACION_ESTELA = 3 // fotogramas entre cada flecha fantasma
const CLIC_MINIMO_MS = 220 // los rayos se ven al menos este tiempo, aunque el clic sea muy rápido

export default function CursorRetro({ estela = true }: Props) {
  const [activo, setActivo] = useState(false)
  const [tipo, setTipo] = useState<Tipo>("flecha")
  const [pulsado, setPulsado] = useState(false)

  const cursorRef = useRef<HTMLDivElement>(null)
  const fantasmasRef = useRef<(HTMLDivElement | null)[]>([])
  const estelaRef = useRef(estela)
  useEffect(() => {
    estelaRef.current = estela
  }, [estela])

  // 1. ¿Se puede usar el cursor animado en este dispositivo?
  useEffect(() => {
    const consulta = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
    )
    const actualizar = () => setActivo(consulta.matches)
    actualizar()
    consulta.addEventListener("change", actualizar)
    return () => consulta.removeEventListener("change", actualizar)
  }, [])

  // 2. Seguir al ratón y decidir qué cursor toca
  useEffect(() => {
    if (!activo) return

    const html = document.documentElement
    html.classList.add("cursor-retro")

    // Precargar las imágenes para que no parpadeen la primera vez
    ;["flecha", "mano", "mano-clic", "reloj", "reloj-2"].forEach((n) => {
      const img = new Image()
      img.src = `/cursores/${n}@2x.png`
    })

    let x = -100
    let y = -100
    let visible = false
    let ultimoMovimiento = 0
    let tipoActual: Tipo = "flecha"
    let inicioClic = 0
    let temporizadorClic: ReturnType<typeof setTimeout> | undefined
    let raf = 0
    const historial: { x: number; y: number }[] = []

    const calcularTipo = (el: Element | null): Tipo => {
      if (!el) return "flecha"
      if (el.closest(SELECTOR_TEXTO)) return "nativo"
      const clicable = !!el.closest(SELECTOR_MANO)
      if (html.dataset.cargando === "true") return clicable ? "mano" : "reloj"
      return clicable ? "mano" : "flecha"
    }

    const cambiarTipo = (nuevo: Tipo) => {
      if (nuevo !== tipoActual) {
        tipoActual = nuevo
        setTipo(nuevo)
      }
    }

    const alMover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      x = e.clientX
      y = e.clientY
      visible = true
      ultimoMovimiento = performance.now()
      cambiarTipo(calcularTipo(e.target as Element))
    }

    const alPulsar = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return
      clearTimeout(temporizadorClic)
      inicioClic = performance.now()
      setPulsado(true)
    }

    const alSoltar = () => {
      const restante = Math.max(
        0,
        CLIC_MINIMO_MS - (performance.now() - inicioClic)
      )
      temporizadorClic = setTimeout(() => setPulsado(false), restante)
    }

    const alSalir = () => {
      visible = false
    }
    const alEntrar = () => {
      visible = true
    }

    // Si empieza o termina una carga sin mover el ratón, cambiar igualmente a reloj / flecha
    const observador = new MutationObserver(() => {
      cambiarTipo(calcularTipo(document.elementFromPoint(x, y)))
    })
    observador.observe(html, {
      attributes: true,
      attributeFilter: ["data-cargando"],
    })

    const bucle = () => {
      const cursor = cursorRef.current
      if (cursor) {
        const t = tipoActual === "nativo" ? "flecha" : tipoActual
        const [hx, hy] = HOTSPOT[t]
        cursor.style.transform = `translate3d(${x - hx}px, ${y - hy}px, 0)`
        cursor.style.opacity = visible && tipoActual !== "nativo" ? "1" : "0"
      }

      // Estela: solo con la flecha y mientras el ratón se mueve
      historial.unshift({ x, y })
      historial.length = Math.min(
        historial.length,
        N_ESTELA * SEPARACION_ESTELA + 1
      )
      const enMovimiento = performance.now() - ultimoMovimiento < 90
      fantasmasRef.current.forEach((fantasma, i) => {
        if (!fantasma) return
        const p = historial[(i + 1) * SEPARACION_ESTELA]
        const mostrar =
          estelaRef.current &&
          visible &&
          enMovimiento &&
          tipoActual === "flecha" &&
          p
        fantasma.style.opacity = mostrar ? String(0.4 - i * 0.09) : "0"
        if (p) fantasma.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`
      })

      raf = requestAnimationFrame(bucle)
    }

    window.addEventListener("pointermove", alMover, { passive: true })
    window.addEventListener("pointerdown", alPulsar)
    window.addEventListener("pointerup", alSoltar)
    html.addEventListener("mouseleave", alSalir)
    html.addEventListener("mouseenter", alEntrar)
    raf = requestAnimationFrame(bucle)

    return () => {
      html.classList.remove("cursor-retro")
      window.removeEventListener("pointermove", alMover)
      window.removeEventListener("pointerdown", alPulsar)
      window.removeEventListener("pointerup", alSoltar)
      html.removeEventListener("mouseleave", alSalir)
      html.removeEventListener("mouseenter", alEntrar)
      observador.disconnect()
      cancelAnimationFrame(raf)
      clearTimeout(temporizadorClic)
    }
  }, [activo])

  if (!activo) return null

  return (
    <>
      {/* Estela de la flecha */}
      {Array.from({ length: N_ESTELA }).map((_, i) => (
        <div
          key={i}
          ref={(el) => {
            fantasmasRef.current[i] = el
          }}
          className={estilos.fantasma}
          aria-hidden="true"
        >
          <img src="/cursores/flecha@2x.png" alt="" width={32} height={32} />
        </div>
      ))}

      {/* Cursor principal */}
      <div ref={cursorRef} className={estilos.cursor} aria-hidden="true">
        {tipo === "flecha" && (
          <img src="/cursores/flecha@2x.png" alt="" width={32} height={32} />
        )}

        {tipo === "mano" && (
          <img
            src={
              pulsado ? "/cursores/mano-clic@2x.png" : "/cursores/mano@2x.png"
            }
            className={pulsado ? estilos.manoPulsada : undefined}
            alt=""
            width={32}
            height={32}
          />
        )}

        {tipo === "reloj" && (
          <div className={estilos.reloj}>
            <img
              className={estilos.relojArenaArriba}
              src="/cursores/reloj@2x.png"
              alt=""
              width={32}
              height={32}
            />
            <img
              className={estilos.relojArenaAbajo}
              src="/cursores/reloj-2@2x.png"
              alt=""
              width={32}
              height={32}
            />
          </div>
        )}
      </div>
    </>
  )
}
