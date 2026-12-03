"use client"

/**
 * Icono de la app "Expresiones": un avatar BoopFace con estética Windows XP
 * (amarillo como los emoticonos de la época, brillo tipo icono glossy y sombra
 * de icono de escritorio).
 *
 * Se usa en el escritorio (48 px), en el menú Inicio (32 px) y en la barra de
 * tareas y la barra de título (16 px). Solo el del escritorio reacciona
 * (reaccionar={true}):
 *   - al pasar el ratón por el botón o llegar con Tab → guiño ('wink')
 *   - al hacer clic                                   → 'love'
 *
 * Diferencias con los avatares del debate (para no confundirlos):
 *   - color amarillo (ningún modelo es amarillo)
 *   - los ojos NO siguen al ratón y no se puede apretar, acariciar ni tirar de
 *     la antena (es un botón: el clic abre la app)
 *
 * Con movimiento reducido: motion="reduce" y sin reacciones.
 */

import type { BoopFace } from "boopface"
import { useTheme } from "next-themes"
import { useEffect, useRef } from "react"

import {
  useMontado,
  useMovimientoReducido,
} from "@/components/contexto-escritorio"

import estilos from "./icono-expresiones.module.css"

interface Props {
  /** 48 escritorio · 32 menú Inicio · 16 barra de tareas y barra de título */
  tamano?: 16 | 32 | 48
  /** true solo en el icono del escritorio */
  reaccionar?: boolean
}

/** Color amarillo emoticono (claro) y uno algo más apagado para el modo oscuro. */
const COLOR_CLARO = "#F2C230"
const COLOR_OSCURO = "#D9A91F"

export default function IconoExpresiones({
  tamano = 48,
  reaccionar = false,
}: Props) {
  const ref = useRef<BoopFace>(null)
  const reducido = useMovimientoReducido()
  const { resolvedTheme } = useTheme()
  const oscuro = useMontado() && resolvedTheme === "dark"

  // Configuración del avatar. Misma versión que los avatares del debate: si
  // se cargaran las dos, <boop-face> se registraría dos veces.
  useEffect(() => {
    let vivo = true
    void import("boopface/lite").then(async () => {
      await customElements.whenDefined("boop-face")
      const el = ref.current
      if (!vivo || !el) return
      el.setHeadRoundness(85) // cabeza redondeada, como un emoticono
      el.setPointerFollow(false) // los ojos no siguen al ratón (no distrae del chat)
      el.setPressSqueeze(false) // es un botón: el clic abre la app
      el.setAntennaDrag(false)
      el.setPetting(false)
    })
    return () => {
      vivo = false
    }
  }, [])

  // Reacciones (solo icono del escritorio y sin movimiento reducido)
  useEffect(() => {
    if (!reaccionar || reducido) return
    const boton = ref.current?.closest("button")
    if (!boton) return

    const tocar = (accion: "wink" | "love") => () => {
      void Promise.resolve(ref.current?.play(accion)).catch(() => {})
    }
    const guino = tocar("wink")
    const amor = tocar("love")

    boton.addEventListener("mouseenter", guino)
    boton.addEventListener("focus", guino)
    boton.addEventListener("click", amor)
    return () => {
      boton.removeEventListener("mouseenter", guino)
      boton.removeEventListener("focus", guino)
      boton.removeEventListener("click", amor)
    }
  }, [reaccionar, reducido])

  return (
    <span
      className={`${estilos.marco} ${tamano === 16 ? estilos.mini : ""}`}
      style={{ width: tamano, height: tamano }}
      aria-hidden="true"
    >
      <boop-face
        ref={ref}
        size={tamano}
        color={oscuro ? COLOR_OSCURO : COLOR_CLARO}
        motion={reducido ? "reduce" : "auto"}
        auto-sleep="0"
        press-squeeze="false"
        antenna-drag="false"
      />
    </span>
  )
}
