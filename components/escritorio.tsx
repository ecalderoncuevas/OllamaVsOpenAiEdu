"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import * as React from "react"

import {
  ContextoEscritorio,
  EVENTO_NUEVO_DEBATE,
  TEXTO_OLLAMA,
  useEscritorio,
  useMontado,
  type Escritorio as ValorEscritorio,
} from "@/components/contexto-escritorio"
import {
  IconoPixel,
  IconoY2K,
  type ColorGominola,
  type NombreIcono,
} from "@/components/iconos"
import { DialogoOllama, PuntoOllama, useOllama } from "@/components/ollama-help"
import { IconoApp, VentanaDialogo } from "@/components/ventana"
import { CATALOGO } from "@/lib/expresiones"
import { cn } from "@/lib/utils"

// ---------------------------------------------------------------------------
// Reloj y tema
// ---------------------------------------------------------------------------

function suscribirReloj(avisar: () => void) {
  const id = window.setInterval(avisar, 15_000)
  return () => window.clearInterval(id)
}

function fechaActual() {
  const ahora = new Date()
  const dia = ahora.toLocaleDateString("es-ES", { weekday: "short" })
  const hora = ahora.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  })
  return `${dia.replace(".", "")} ${hora}`
}

// En el servidor no se conoce la hora de quien abre la página.
function Reloj() {
  const fecha = React.useSyncExternalStore(
    suscribirReloj,
    fechaActual,
    () => ""
  )
  return (
    <time className="font-mono text-xs whitespace-nowrap tabular-nums">
      {fecha || "--:--"}
    </time>
  )
}

function useTema() {
  const { resolvedTheme, setTheme } = useTheme()
  const montado = useMontado()
  const oscuro = montado && resolvedTheme === "dark"
  return {
    oscuro,
    alternar: () => setTheme(oscuro ? "light" : "dark"),
    etiqueta: oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro",
  }
}

function InterruptorTema() {
  const { oscuro, alternar, etiqueta } = useTema()
  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={etiqueta}
      title={etiqueta}
      className="menu-boton min-w-7 justify-center text-sm"
    >
      <IconoPixel icono={oscuro ? "sol" : "luna"} />
    </button>
  )
}

// ---------------------------------------------------------------------------
// Barra de menús (arriba)
// ---------------------------------------------------------------------------

type Opcion =
  | { texto: string; href: string; actual?: boolean }
  | { texto: string; accion: () => void }

function Menu({
  titulo,
  opciones,
  abierto,
  onAbrir,
  onCerrar,
  onPasar,
}: {
  titulo: string
  opciones: Opcion[]
  abierto: boolean
  onAbrir: () => void
  onCerrar: (devolverFoco?: boolean) => void
  onPasar: () => void
}) {
  const id = `menu-${React.useId()}`
  const botonRef = React.useRef<HTMLButtonElement>(null)

  return (
    <li
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !abierto) return
        event.stopPropagation()
        onCerrar()
        botonRef.current?.focus()
      }}
    >
      <button
        ref={botonRef}
        type="button"
        className="menu-boton"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => (abierto ? onCerrar() : onAbrir())}
        // Como en Mac: con un menú abierto, basta pasar por encima de otro.
        onPointerEnter={onPasar}
      >
        {titulo}
      </button>
      {abierto && (
        <ul id={id} className="menu-lista">
          {opciones.map((opcion) => (
            <li key={opcion.texto}>
              {"href" in opcion ? (
                <Link
                  href={opcion.href}
                  className="menu-item"
                  aria-current={opcion.actual ? "page" : undefined}
                  onClick={() => onCerrar()}
                >
                  {opcion.texto}
                </Link>
              ) : (
                <button
                  type="button"
                  className="menu-item w-full"
                  onClick={() => {
                    onCerrar()
                    opcion.accion()
                  }}
                >
                  {opcion.texto}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function BarraMenus() {
  const { prueba, ollama, abrirAyuda, abrirLeyenda, nuevoDebate } =
    useEscritorio()
  const tema = useTema()
  const [abierto, setAbierto] = React.useState<string | null>(null)
  const barraRef = React.useRef<HTMLElement>(null)

  // Se cierra al pulsar fuera.
  React.useEffect(() => {
    if (!abierto) return
    const alPulsar = (event: PointerEvent) => {
      if (!barraRef.current?.contains(event.target as Node)) setAbierto(null)
    }
    document.addEventListener("pointerdown", alPulsar)
    return () => document.removeEventListener("pointerdown", alPulsar)
  }, [abierto])

  const menus: { titulo: string; opciones: Opcion[] }[] = [
    {
      titulo: "Archivo",
      opciones: [
        { texto: "Nuevo debate", accion: nuevoDebate },
        { texto: tema.etiqueta, accion: tema.alternar },
      ],
    },
    {
      titulo: "Debate",
      opciones: [
        { texto: "Mesa de debate", href: "/", actual: !prueba },
        { texto: "Comprobar mi Ollama", accion: ollama.comprobar },
      ],
    },
    {
      titulo: "Expresiones",
      opciones: [
        { texto: "Modo prueba · 28", href: "/prueba", actual: prueba },
        { texto: "Las 28 expresiones", accion: abrirLeyenda },
      ],
    },
    {
      titulo: "Ayuda",
      opciones: [{ texto: "Cómo usar tu Ollama", accion: abrirAyuda }],
    },
  ]

  return (
    <header ref={barraRef} className="barra-menus cristal">
      <Link
        href="/"
        className="menu-boton gap-2 font-bold"
        aria-label="Mesa de debate IA: inicio"
      >
        <IconoApp />
        <span>Mesa de debate IA</span>
      </Link>
      <nav aria-label="Menús" className="hidden md:block">
        <ul className="flex items-center gap-0.5">
          {menus.map(({ titulo, opciones }) => (
            <Menu
              key={titulo}
              titulo={titulo}
              opciones={opciones}
              abierto={abierto === titulo}
              onAbrir={() => setAbierto(titulo)}
              onCerrar={() => setAbierto(null)}
              onPasar={() => {
                if (abierto) setAbierto(titulo)
              }}
            />
          ))}
        </ul>
      </nav>
      <span className="flex-1" />
      <InterruptorTema />
      <button
        type="button"
        onClick={ollama.comprobar}
        disabled={ollama.estado === "comprobando"}
        title="Comprobar mi Ollama"
        className="menu-boton hidden md:inline-flex"
      >
        <PuntoOllama estado={ollama.estado} />
        {TEXTO_OLLAMA[ollama.estado]}
      </button>
      <span className="px-1.5">
        <Reloj />
      </span>
    </header>
  )
}

// ---------------------------------------------------------------------------
// Dock (abajo)
// ---------------------------------------------------------------------------

type ElementoDock = {
  nombre: string
  icono: NombreIcono
  color: ColorGominola
  // En pantalla estrecha solo caben tres.
  siempre?: boolean
  separado?: boolean
} & ({ href: string; abierta: boolean } | { accion: () => void })

// Al pulsar, el icono rebota como una app que se abre. Se reinicia la
// animación aunque se pulse varias veces seguidas.
function rebotar(el: HTMLElement) {
  el.classList.remove("rebotando")
  void el.offsetWidth
  el.classList.add("rebotando")
}

function Dock() {
  const { prueba, abrirAyuda, abrirLeyenda, nuevoDebate } = useEscritorio()

  const elementos: ElementoDock[] = [
    {
      nombre: "Mesa de debate IA",
      icono: "debate",
      color: "azul",
      href: "/",
      abierta: !prueba,
      siempre: true,
    },
    {
      nombre: "Modo prueba · 28",
      icono: "prueba",
      color: "magenta",
      href: "/prueba",
      abierta: prueba,
      siempre: true,
    },
    {
      nombre: "Expresiones",
      icono: "expresiones",
      color: "verde",
      accion: abrirLeyenda,
    },
    {
      nombre: "Cómo usar tu Ollama",
      icono: "ayuda",
      color: "naranja",
      accion: abrirAyuda,
    },
    {
      nombre: prueba
        ? "Papelera: salir del modo prueba"
        : "Papelera: nuevo debate",
      icono: "papelera",
      color: "gris",
      accion: nuevoDebate,
      siempre: true,
      separado: true,
    },
  ]

  return (
    <nav aria-label="Dock" className="dock cristal">
      {elementos.map((elemento) => {
        const contenido = (
          <>
            <IconoY2K icono={elemento.icono} color={elemento.color} />
            <span aria-hidden="true" className="dock-tooltip">
              {elemento.nombre}
            </span>
          </>
        )
        const clase = cn("dock-item", !elemento.siempre && "max-md:hidden")
        return (
          <React.Fragment key={elemento.icono}>
            {elemento.separado && (
              <span aria-hidden="true" className="dock-separador" />
            )}
            {"href" in elemento ? (
              <Link
                href={elemento.href}
                aria-label={elemento.nombre}
                aria-current={elemento.abierta ? "page" : undefined}
                className={clase}
                onClick={(event) => rebotar(event.currentTarget)}
              >
                {contenido}
              </Link>
            ) : (
              <button
                type="button"
                aria-label={elemento.nombre}
                className={clase}
                onClick={(event) => {
                  rebotar(event.currentTarget)
                  elemento.accion()
                }}
              >
                {contenido}
              </button>
            )}
          </React.Fragment>
        )
      })}
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Iconos del escritorio y pegatinas
// ---------------------------------------------------------------------------

function IconosEscritorio() {
  const { abrirAyuda, abrirLeyenda, nuevoDebate } = useEscritorio()
  const router = useRouter()

  const iconos: {
    nombre: string
    icono: NombreIcono
    color: ColorGominola
    accion: () => void
  }[] = [
    // "Mi equipo": DeepSeek modera con el Ollama de este equipo.
    {
      nombre: "Mi equipo",
      icono: "equipo",
      color: "turquesa",
      accion: abrirAyuda,
    },
    {
      nombre: "Debates",
      icono: "debate",
      color: "azul",
      accion: () => router.push("/"),
    },
    {
      nombre: "Expresiones",
      icono: "expresiones",
      color: "verde",
      accion: abrirLeyenda,
    },
    {
      nombre: "Papelera",
      icono: "papelera",
      color: "gris",
      accion: nuevoDebate,
    },
  ]

  return (
    <nav
      aria-label="Escritorio"
      className="fixed top-12 right-6 z-10 hidden xl:block"
    >
      <ul className="flex flex-col gap-[18px]">
        {iconos.map(({ nombre, icono, color, accion }) => (
          <li key={nombre}>
            <button type="button" className="icono-escritorio" onClick={accion}>
              <IconoY2K icono={icono} color={color} />
              <span className="etiqueta-escritorio cristal">{nombre}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

// Estrella de 12 puntas.
function puntosEstrella(puntas: number, exterior: number, interior: number) {
  return Array.from({ length: puntas * 2 }, (_, i) => {
    const radio = i % 2 === 0 ? exterior : interior
    const angulo = (Math.PI * i) / puntas - Math.PI / 2
    return `${(60 + radio * Math.cos(angulo)).toFixed(1)},${(60 + radio * Math.sin(angulo)).toFixed(1)}`
  }).join(" ")
}

const ESTRELLA = puntosEstrella(12, 58, 24)

// Decoración Y2K: solo en los márgenes, detrás de la tarjeta y oculta a los
// lectores de pantalla. La cuarta pegatina (el rótulo verde de la ronda) va
// dentro de la tarjeta porque además informa.
function Pegatinas() {
  return (
    <div aria-hidden="true" className="pointer-events-none hidden lg:block">
      <svg
        viewBox="0 0 120 120"
        className="fixed top-12 left-[1.5vw] z-0 size-[120px] rotate-[8deg] drop-shadow-[2px_3px_0_rgb(0_0_0/0.15)]"
      >
        <polygon points={ESTRELLA} fill="var(--sticker-magenta)" />
      </svg>
      <p className="pegatina-2000 fixed right-6 bottom-3 z-0">2000</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Leyenda de las 28 expresiones
// ---------------------------------------------------------------------------

function DialogoLeyenda({ ref }: { ref: React.Ref<HTMLDialogElement> }) {
  return (
    <VentanaDialogo ref={ref} id="leyenda" titulo="Las 28 expresiones">
      <div className="max-h-[60dvh] overflow-y-auto px-5 py-4">
        <p className="mb-3 text-sm">
          En cada turno, el propio modelo elige una de estas expresiones y su
          avatar la reproduce. Si elige una que no existe, el avatar se queda en
          reposo.
        </p>
        <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {CATALOGO.map(({ valor, etiqueta }, i) => (
            <li
              key={valor}
              className="flex items-baseline gap-2 border-b border-linea py-1"
            >
              <span className="w-6 font-mono text-xs text-texto-suave">
                {i + 1}
              </span>
              <span className="flex-1">{etiqueta}</span>
              <code className="font-mono text-xs text-texto-suave">
                {valor}
              </code>
            </li>
          ))}
        </ol>
      </div>
      <form
        method="dialog"
        className="flex flex-wrap justify-end gap-3 px-5 pt-2 pb-4"
      >
        <Link
          href="/prueba"
          className="boton"
          onClick={(event) => event.currentTarget.closest("dialog")?.close()}
        >
          Probar las 28 en el modo prueba
        </Link>
        <button className="boton boton-principal">Cerrar</button>
      </form>
    </VentanaDialogo>
  )
}

// ---------------------------------------------------------------------------
// Escritorio
// ---------------------------------------------------------------------------

// Fondo, barra de menús, Dock, iconos y pegatinas. La tarjeta de chat va en
// medio y es la protagonista.
// Va en el layout: así el estado de Ollama y las ventanas siguen igual al
// pasar del debate al modo prueba.
export function Escritorio({ children }: { children: React.ReactNode }) {
  const prueba = usePathname() === "/prueba"
  const router = useRouter()
  const { estado, mensaje, comprobar } = useOllama()
  const ayudaRef = React.useRef<HTMLDialogElement>(null)
  const leyendaRef = React.useRef<HTMLDialogElement>(null)

  const valor = React.useMemo<ValorEscritorio>(
    () => ({
      prueba,
      ollama: { estado, mensaje, comprobar: () => void comprobar() },
      abrirAyuda: () => ayudaRef.current?.showModal(),
      abrirLeyenda: () => leyendaRef.current?.showModal(),
      nuevoDebate: () => {
        if (prueba) router.push("/")
        else window.dispatchEvent(new Event(EVENTO_NUEVO_DEBATE))
      },
    }),
    [prueba, estado, mensaje, comprobar, router]
  )

  return (
    <ContextoEscritorio value={valor}>
      <div className="escritorio min-h-dvh">
        <BarraMenus />
        <Pegatinas />
        <main className="relative z-10 flex justify-center pt-[var(--alto-menus)] pb-[var(--alto-dock)] md:pt-[calc(var(--alto-menus)+12px)]">
          {children}
        </main>
        <IconosEscritorio />
        <Dock />
        <DialogoOllama ref={ayudaRef} />
        <DialogoLeyenda ref={leyendaRef} />
      </div>
    </ContextoEscritorio>
  )
}
