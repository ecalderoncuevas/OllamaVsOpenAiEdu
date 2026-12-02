import "react"

// Para que TypeScript acepte la etiqueta <boop-face> en JSX.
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
        "idle-gaze"?: string
        "eye-color"?: string
      }
    }
  }
}
