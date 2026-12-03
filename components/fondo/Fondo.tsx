"use client"

/**
 * Fondo del escritorio: paisaje del Pirineo (día / noche) con animación suave en CSS.
 *
 * Archivos en /public/fondo/:
 *   paisaje-claro.webp    → foto de día (modo claro)
 *   paisaje-oscuro.webp   → foto de noche (modo oscuro)
 *
 * Animación: la foto se desplaza y acerca MUY despacio (90 s ida y vuelta), así las nubes
 * de la propia imagen parecen moverse. Con movimiento reducido, la foto se queda quieta.
 */

import estilos from "./fondo.module.css"

type Tema = "claro" | "oscuro"

interface Props {
  // null mientras no se sabe el tema (antes de hidratar): así no aparece la
  // foto de día un instante en modo oscuro. Se ve el color base.
  tema: Tema | null
}

export default function Fondo({ tema }: Props) {
  return (
    <div className={estilos.fondo} aria-hidden="true">
      {/* key={tema}: al cambiar de modo se cambia la foto */}
      {tema && (
        // Decorativo, a pantalla completa y animado con CSS: no hace falta next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={tema}
          className={estilos.paisaje}
          src={`/fondo/paisaje-${tema}.webp`}
          alt=""
        />
      )}

      <div className={estilos.capa} />
    </div>
  )
}
