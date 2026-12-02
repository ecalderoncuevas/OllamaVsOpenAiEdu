import * as React from "react"

import { cn } from "@/lib/utils"

// Botones _ □ ✕ de la barra de título estilo XP. En la tarjeta solo decoran,
// así que se ocultan a los lectores de pantalla.
export function BotonesVentana({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex gap-1", className)}>
      <span className="boton-ventana">_</span>
      <span className="boton-ventana">□</span>
      <span className="boton-ventana boton-ventana-cerrar">✕</span>
    </span>
  )
}

// Icono de la app: el cuadradito de cuatro colores.
export function IconoApp({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-4 shrink-0 grid-cols-2 gap-px overflow-hidden rounded-[3px] shadow-[0_0_0_1px_rgb(255_255_255/0.5)]",
        className
      )}
    >
      <span className="bg-[var(--icono-verde)]" />
      <span className="bg-[var(--icono-naranja)]" />
      <span className="bg-[var(--icono-azul)]" />
      <span className="bg-[var(--sticker-verde)]" />
    </span>
  )
}

// Ventana de aviso del sistema, inspirada en el "Important Notice" de Windows
// 98: barra de título XP azul y cuerpo neumórfico.
export function Aviso({
  titulo,
  icono = "i",
  className,
  children,
  ...props
}: React.ComponentProps<"section"> & { titulo: string; icono?: string }) {
  return (
    <section className={cn("aviso", className)} {...props}>
      <h2 className="barra-xp aviso-titulo">
        <span
          aria-hidden="true"
          className="grid size-[18px] place-items-center rounded-full bg-xp-titulo-texto font-mono text-[11px] font-semibold text-[var(--xp-titulo-2)]"
        >
          {icono}
        </span>
        <span className="flex-1">{titulo}</span>
        <span aria-hidden="true" className="boton-ventana boton-ventana-cerrar">
          ✕
        </span>
      </h2>
      {children}
    </section>
  )
}

// Cuadro de diálogo nativo con barra de título XP. Aquí el ✕ sí cierra.
export function VentanaDialogo({
  id,
  titulo,
  children,
  ref,
}: {
  id: string
  titulo: string
  children: React.ReactNode
  ref: React.Ref<HTMLDialogElement>
}) {
  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-titulo`}
      className="ventana-dialogo"
    >
      <div className="barra-xp">
        <IconoApp />
        <h2 id={`${id}-titulo`} className="flex-1">
          {titulo}
        </h2>
        <form method="dialog">
          <button
            aria-label="Cerrar"
            className="boton-ventana boton-ventana-cerrar"
          >
            ✕
          </button>
        </form>
      </div>
      {children}
    </dialog>
  )
}
