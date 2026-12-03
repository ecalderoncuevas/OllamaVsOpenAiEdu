import "react"

// Tipos para usar <boop-face> en JSX. Añade press-squeeze, antenna-drag y
// wake-on (icono de Expresiones), además de los que ya usaban los avatares.
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "boop-face": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        size?: number | string
        color?: string
        skin?: string | number
        motion?: "auto" | "reduce" | "full"
        "auto-sleep"?: string
        "press-squeeze"?: "true" | "false"
        "antenna-drag"?: "true" | "false"
        "wake-on"?: "activity" | "interaction" | "manual"
        "idle-gaze"?: string
        "eye-color"?: string
      }
    }
  }
}
