"use client"

import type { BoopFace } from "boopface"
import { useTheme } from "next-themes"
import * as React from "react"

import { useMontado } from "@/components/contexto-escritorio"
import { MODELOS, type Modelo } from "@/lib/debate"
import { cn } from "@/lib/utils"

// Estilo común (mismo marco MSN, tamaño, acabado plano y sin dormirse) y
// rasgos propios: color y forma de la cabeza, de más cuadrada a redonda. El
// color cambia con el tema para que se vea bien sobre los dos fondos.
export const ESTILO_AVATAR: Record<
  Modelo,
  { claro: string; oscuro: string; redondez: number; cara: string }
> = {
  openai: {
    claro: "#17694A",
    oscuro: "#3FA97C",
    redondez: 40,
    cara: "rounded-[8px]",
  },
  mistral: {
    claro: "#9A440D",
    oscuro: "#D8763A",
    redondez: 70,
    cara: "rounded-[13px]",
  },
  deepseek: {
    claro: "#2445A3",
    oscuro: "#6F8FEA",
    redondez: 100,
    cara: "rounded-full",
  },
}

export type Registrar = (modelo: Modelo, avatar: BoopFace | null) => void

// Un avatar BoopFace. Los Web Components solo existen en el navegador, así que
// la librería se carga aquí y el avatar se registra cuando está listo.
// "boopface/lite" tiene todas las expresiones; solo le faltan las skins, que
// aquí no se usan (y cuyo cargador dinámico no admite Turbopack).
export function Avatar({
  modelo,
  reducido,
  registrar,
  className,
}: {
  modelo: Modelo
  reducido: boolean
  registrar: Registrar
  className?: string
}) {
  const ref = React.useRef<BoopFace>(null)
  const { resolvedTheme } = useTheme()
  const oscuro = useMontado() && resolvedTheme === "dark"
  const estilo = ESTILO_AVATAR[modelo]
  const { redondez } = estilo
  const color = oscuro ? estilo.oscuro : estilo.claro

  React.useEffect(() => {
    let vivo = true
    void import("boopface/lite").then(async () => {
      await customElements.whenDefined("boop-face")
      const avatar = ref.current
      if (!vivo || !avatar) return
      avatar.setHeadRoundness(redondez)
      registrar(modelo, avatar)
    })
    return () => {
      vivo = false
      registrar(modelo, null)
    }
  }, [modelo, redondez, registrar])

  return (
    <boop-face
      ref={ref}
      color={color}
      motion={reducido ? "reduce" : "auto"}
      auto-sleep="0"
      role="img"
      aria-label={`Avatar de ${MODELOS[modelo].name}`}
      className={cn("block shrink-0", className)}
    />
  )
}

// Cara pequeña junto a cada mensaje. Es decorativa: el nombre del modelo
// siempre va escrito al lado.
export function MiniCara({
  modelo,
  className,
}: {
  modelo: Modelo
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        `modelo-${modelo}`,
        "relative grid size-8 shrink-0 place-items-center bg-acento shadow-relieve-sm md:size-10",
        ESTILO_AVATAR[modelo].cara,
        className
      )}
    >
      <span className="absolute -top-1.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-acento" />
      <span className="flex gap-1.5">
        <span className="h-2.5 w-1.5 rounded-full bg-crema md:h-3" />
        <span className="h-2.5 w-1.5 rounded-full bg-crema md:h-3" />
      </span>
    </span>
  )
}
