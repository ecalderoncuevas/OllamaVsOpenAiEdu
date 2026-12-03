"use client"

/**
 * Texto que aparece palabra a palabra con un pequeño desenfoque que se aclara,
 * como el "Blur Text" de React Bits (mismas props principales: text, delay,
 * stepDuration, onAnimationComplete).
 *
 * Diferencias con el de React Bits:
 *  - Animación CSS en vez de la librería `motion`: no añade dependencias.
 *  - Respeta los espacios y saltos de línea del texto (white-space: pre-wrap),
 *    así que al terminar no salta nada al cambiar al párrafo normal.
 *  - Si la ventana está minimizada (display: none), la animación no corre y no
 *    avisa: el debate se queda esperando hasta que vuelva a verse.
 */

import * as React from "react"

import estilos from "./blur-text.module.css"

type Props = {
  text: string
  /** Milisegundos entre una palabra y la siguiente */
  delay?: number
  /** Segundos que tarda cada palabra en aparecer */
  stepDuration?: number
  className?: string
  /** Se llama cuando termina de aparecer la última palabra */
  onAnimationComplete?: () => void
}

// Palabras y espacios por separado: los espacios se quedan como texto normal.
function trocear(texto: string) {
  let n = 0
  return texto
    .split(/(\s+)/)
    .filter(Boolean)
    .map((parte) =>
      /^\s+$/.test(parte) ? { parte, palabra: -1 } : { parte, palabra: n++ }
    )
}

export default function BlurText({
  text,
  delay = 45,
  stepDuration = 0.22,
  className,
  onAnimationComplete,
}: Props) {
  const partes = React.useMemo(() => trocear(text), [text])
  const ultima = partes.reduce((max, p) => Math.max(max, p.palabra), -1)

  return (
    <p className={`${estilos.texto} ${className ?? ""}`}>
      {partes.map(({ parte, palabra }, i) =>
        palabra < 0 ? (
          parte
        ) : (
          <span
            key={i}
            className={estilos.palabra}
            style={{
              animationDelay: `${palabra * delay}ms`,
              animationDuration: `${stepDuration}s`,
            }}
            onAnimationEnd={
              palabra === ultima ? () => onAnimationComplete?.() : undefined
            }
          >
            {parte}
          </span>
        )
      )}
    </p>
  )
}
