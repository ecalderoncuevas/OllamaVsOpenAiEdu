"use client"

import * as React from "react"

import { useEscritorio } from "@/components/contexto-escritorio"
import IconoApp from "@/components/iconos/IconoApp"
import { IconoPixel } from "@/components/iconos/IconoPixel"
import { APPS, limitarPosicion, type IdApp } from "@/lib/ventanas"
import { cn } from "@/lib/utils"

const ENFOCABLES =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Una "app" del escritorio: barra de título XP con _ □ ✕ que funcionan y
// cuerpo neumórfico. Se mueve arrastrando la barra de título (sin librerías,
// con Pointer Events) y nunca se pierde fuera de la pantalla. Arrastrar no es
// necesario para nada: "□ Maximizar" sirve de alternativa.
export function Ventana({
  id,
  children,
  sinRelleno = false,
}: {
  id: IdApp
  children: React.ReactNode
  sinRelleno?: boolean
}) {
  const {
    estado,
    activa: idActiva,
    movil,
    enfocar,
    cerrar,
    minimizar,
    alternarMaximizar,
    mover,
  } = useEscritorio()
  const v = estado.ventanas[id]
  const app = APPS[id]
  const activa = idActiva === id
  const maximizada = v.maximizada || movil
  const tituloId = `titulo-${id}`

  const ref = React.useRef<HTMLElement>(null)
  const cuerpoRef = React.useRef<HTMLDivElement>(null)
  const arrastre = React.useRef<{
    px: number
    py: number
    x: number
    y: number
    fin: { x: number; y: number }
  } | null>(null)
  // Lo que tenía el foco antes de abrir la ventana: al cerrarla, vuelve ahí.
  const volverA = React.useRef<HTMLElement | null>(null)

  // Al abrirla (o restaurarla) a petición del usuario, el foco va a su
  // primer control.
  React.useEffect(() => {
    if (v.foco === 0) return
    const anterior = document.activeElement
    if (anterior instanceof HTMLElement && !ref.current?.contains(anterior)) {
      volverA.current = anterior
    }
    const primero = cuerpoRef.current?.querySelector<HTMLElement>(ENFOCABLES)
    ;(primero ?? ref.current)?.focus({ preventScroll: true })
  }, [v.foco])

  React.useEffect(
    () => () => {
      const destino = volverA.current
      if (destino?.isConnected && destino.offsetParent !== null) {
        destino.focus({ preventScroll: true })
      }
    },
    []
  )

  function empezarArrastre(event: React.PointerEvent<HTMLElement>) {
    if (maximizada || event.button !== 0) return
    if ((event.target as HTMLElement).closest("button")) return
    event.currentTarget.setPointerCapture(event.pointerId)
    arrastre.current = {
      px: event.clientX,
      py: event.clientY,
      x: v.x,
      y: v.y,
      fin: { x: v.x, y: v.y },
    }
  }

  // Mientras se arrastra, se mueve el DOM directamente (va más fluido) y al
  // soltar se guarda la posición.
  function alMover(event: React.PointerEvent<HTMLElement>) {
    const inicio = arrastre.current
    if (!inicio || !ref.current) return
    const fin = limitarPosicion(
      inicio.x + event.clientX - inicio.px,
      inicio.y + event.clientY - inicio.py,
      v.ancho,
      estado.area
    )
    inicio.fin = fin
    ref.current.style.transform = `translate(${fin.x}px, ${fin.y}px)`
  }

  function alSoltar() {
    const inicio = arrastre.current
    if (!inicio) return
    arrastre.current = null
    if (inicio.fin.x !== v.x || inicio.fin.y !== v.y) {
      mover(id, inicio.fin.x, inicio.fin.y)
    }
  }

  // Al minimizar, el foco pasa a su botón de la barra de tareas.
  function alMinimizar() {
    minimizar(id)
    requestAnimationFrame(() => document.getElementById(`tarea-${id}`)?.focus())
  }

  const alto = maximizada ? estado.area.alto : (v.alto ?? estado.area.alto)
  const estilo: React.CSSProperties & Record<"--alto-ventana", string> =
    maximizada
      ? { zIndex: v.z, "--alto-ventana": `${estado.area.alto}px` }
      : {
          transform: `translate(${v.x}px, ${v.y}px)`,
          width: v.ancho,
          height: v.alto ?? undefined,
          maxHeight: estado.area.alto - v.y,
          zIndex: v.z,
          "--alto-ventana": `${Math.min(alto, estado.area.alto - v.y)}px`,
        }

  return (
    <section
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby={tituloId}
      tabIndex={-1}
      hidden={v.minimizada || (movil && !activa)}
      className={cn(
        "ventana",
        activa && "ventana--activa",
        maximizada && "ventana--maximizada"
      )}
      style={estilo}
      onPointerDown={() => enfocar(id)}
      onFocus={() => enfocar(id)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !app.aviso) return
        event.stopPropagation()
        cerrar(id)
      }}
    >
      <header
        // Se arrastra con la flecha normal, como en Windows antiguo.
        className="ventana__titulo"
        onPointerDown={empezarArrastre}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        onDoubleClick={(event) => {
          if (movil || (event.target as HTMLElement).closest("button")) return
          alternarMaximizar(id)
        }}
      >
        <IconoDeApp id={id} tamano={16} />
        <h2 id={tituloId}>{app.titulo}</h2>
        <div className="ventana__botones">
          <button
            type="button"
            aria-label={`Minimizar ${app.titulo}`}
            title="Minimizar"
            onClick={alMinimizar}
          >
            <span aria-hidden="true" className="-mt-1.5">
              _
            </span>
          </button>
          {!movil && (
            <button
              type="button"
              aria-label={`${v.maximizada ? "Restaurar" : "Maximizar"} ${app.titulo}`}
              title={v.maximizada ? "Restaurar" : "Maximizar"}
              onClick={() => alternarMaximizar(id)}
            >
              <span aria-hidden="true">{v.maximizada ? "❐" : "□"}</span>
            </button>
          )}
          <button
            type="button"
            aria-label={`Cerrar ${app.titulo}`}
            title="Cerrar"
            className="cerrar"
            onClick={() => cerrar(id)}
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      </header>
      <div
        ref={cuerpoRef}
        className={cn("ventana__cuerpo @container", sinRelleno && "p-0")}
      >
        {children}
      </div>
    </section>
  )
}

// Icono de una ventana. La Bienvenida no es una app del escritorio: lleva la
// "i" pixelada; las demás, su icono de lib/iconos.ts.
export function IconoDeApp({ id, tamano }: { id: IdApp; tamano: 16 | 32 }) {
  if (id === "bienvenida") {
    return (
      <IconoPixel
        icono="info"
        className={cn("shrink-0", tamano === 16 ? "size-4" : "size-8")}
      />
    )
  }
  return <IconoApp id={id} tamano={tamano} />
}

// Logo de la app: el cuadradito de cuatro colores. Es el del botón Inicio:
// nunca el logo de Windows.
export function LogoApp({ className }: { className?: string }) {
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
      <span className="bg-[var(--icono-amarillo)]" />
    </span>
  )
}

// Ventana de aviso dentro de una app (pregunta y conclusión), inspirada en el
// "Important Notice": barra de título XP azul y cuerpo neumórfico. Su ✕ solo
// decora.
export function Aviso({
  titulo,
  icono = "i",
  className,
  children,
  ...props
}: React.ComponentProps<"section"> & { titulo: string; icono?: string }) {
  return (
    <section className={cn("aviso", className)} {...props}>
      <h3 className="barra-xp aviso-titulo">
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
      </h3>
      {children}
    </section>
  )
}

// Cuadro de diálogo nativo con barra de título XP (el aviso de la Papelera).
// Aquí el ✕ sí cierra, igual que Esc.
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
        <LogoApp />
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
