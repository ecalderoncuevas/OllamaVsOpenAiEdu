"use client"

/**
 * Pinta el icono de una app en cualquier sitio: escritorio (48), menú Inicio
 * (32), barra de tareas y barras de título (16). Para "Expresiones" pinta el
 * avatar BoopFace (IconoExpresiones); para el resto, la imagen de
 * /public/icons/. Si un día cambia un icono, se cambia solo en lib/iconos.ts.
 */

import { ICONOS, type IdIcono } from "@/lib/iconos"

import IconoExpresiones from "./IconoExpresiones"

interface Props {
  id: IdIcono
  tamano?: 16 | 32 | 48
  /** Solo para el icono del escritorio de Expresiones (guiño al pasar el ratón) */
  reaccionar?: boolean
}

export default function IconoApp({
  id,
  tamano = 48,
  reaccionar = false,
}: Props) {
  const icono = ICONOS[id]

  if (id === "expresiones" || !icono.src) {
    return <IconoExpresiones tamano={tamano} reaccionar={reaccionar} />
  }

  return (
    // Ilustraciones con degradados, no píxel art: sin image-rendering pixelated.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={icono.src}
      alt=""
      aria-hidden="true"
      width={tamano}
      height={tamano}
      draggable={false}
      className="shrink-0"
      style={{
        width: tamano,
        height: tamano,
        objectFit: "contain",
        filter:
          tamano >= 32 ? "drop-shadow(0 2px 2px rgba(0,0,0,.35))" : undefined,
      }}
    />
  )
}
