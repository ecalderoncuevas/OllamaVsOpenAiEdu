"use client"

import { useTheme } from "next-themes"
import * as React from "react"

import {
  AppBienvenida,
  AppComprobar,
  AppExpresiones,
  AppManual,
  CLAVE_SIN_BIENVENIDA,
} from "@/components/apps"
import { Chat } from "@/components/chat"
import {
  CONSULTA_MOVIL,
  ContextoEscritorio,
  TEXTO_OLLAMA,
  useConsulta,
  useEscritorio,
  useMontado,
  type Escritorio as ValorEscritorio,
} from "@/components/contexto-escritorio"
import CursorRetro from "@/components/cursor/CursorRetro"
import VentanaHistorial from "@/components/historial/VentanaHistorial"
import VentanaPapelera from "@/components/historial/VentanaPapelera"
import BocadilloBandeja, {
  type EstadoBocadillo,
} from "@/components/escritorio/BocadilloBandeja"
import { DebateProvider, useDebate } from "@/components/estado-debate"
import Fondo from "@/components/fondo/Fondo"
import IconoApp from "@/components/iconos/IconoApp"
import { IconoPixel } from "@/components/iconos/IconoPixel"
import { PuntoOllama, useOllama } from "@/components/ollama-help"
import {
  IconoDeApp,
  LogoApp,
  Ventana,
  VentanaDialogo,
} from "@/components/ventana"
import { usePreferenciasCursor } from "@/hooks/usePreferenciasCursor"
import { cn } from "@/lib/utils"
import {
  ALTO_BARRA_TAREAS,
  APPS,
  ESTADO_INICIAL,
  esIdApp,
  reducerVentanas,
  ventanaActiva,
  type Area,
  type IdApp,
} from "@/lib/ventanas"

// ---------------------------------------------------------------------------
// Reloj y tema
// ---------------------------------------------------------------------------

function suscribirReloj(avisar: () => void) {
  const id = window.setInterval(avisar, 15_000)
  return () => window.clearInterval(id)
}

function horaActual() {
  return new Date().toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

// En el servidor no se conoce la hora de quien abre la página.
function Reloj() {
  const hora = React.useSyncExternalStore(suscribirReloj, horaActual, () => "")
  return (
    <time className="font-mono text-[11px] whitespace-nowrap tabular-nums">
      {hora || "--:--"}
    </time>
  )
}

function useTema() {
  const { resolvedTheme, setTheme } = useTheme()
  const montado = useMontado()
  const oscuro = montado && resolvedTheme === "dark"
  return {
    montado,
    oscuro,
    alternar: () => setTheme(oscuro ? "light" : "dark"),
    etiqueta: oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro",
  }
}

// ---------------------------------------------------------------------------
// Menú Inicio
// ---------------------------------------------------------------------------

// Las apps del menú Inicio y del escritorio: todas tienen su icono en
// lib/iconos.ts.
const APPS_MENU = [
  "debate",
  "prueba",
  "manual",
  "comprobar",
  "expresiones",
  "historial",
] as const satisfies readonly IdApp[]

const OPCION_MENU = '[role="menuitem"], [role="menuitemcheckbox"]'

function OpcionCasilla({
  marcada,
  desactivada = false,
  onCambiar,
  children,
}: {
  marcada: boolean
  desactivada?: boolean
  onCambiar: () => void
  children: React.ReactNode
}) {
  return (
    <li role="none">
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={marcada}
        aria-disabled={desactivada || undefined}
        tabIndex={-1}
        className="menu-inicio__opcion menu-inicio__opcion--pie"
        onClick={() => {
          if (!desactivada) onCambiar()
        }}
      >
        <span aria-hidden="true" className="menu-inicio__casilla">
          {marcada ? "✓" : ""}
        </span>
        {children}
      </button>
    </li>
  )
}

function MenuInicio({
  id,
  onCerrar,
}: {
  id: string
  onCerrar: (devolverFoco: boolean) => void
}) {
  const { abrir, pedirNuevoDebate, cursor } = useEscritorio()
  const tema = useTema()
  const listaRef = React.useRef<HTMLUListElement>(null)

  // Al abrirse, el foco va a la primera opción.
  React.useEffect(() => {
    listaRef.current?.querySelector<HTMLElement>(OPCION_MENU)?.focus()
  }, [])

  function elegir(accion: () => void) {
    onCerrar(false)
    accion()
  }

  function alPulsarTecla(event: React.KeyboardEvent) {
    const opciones = [
      ...(listaRef.current?.querySelectorAll<HTMLElement>(OPCION_MENU) ?? []),
    ]
    const actual = opciones.indexOf(document.activeElement as HTMLElement)
    let siguiente: number | null = null
    if (event.key === "ArrowDown") siguiente = (actual + 1) % opciones.length
    else if (event.key === "ArrowUp")
      siguiente = (actual - 1 + opciones.length) % opciones.length
    else if (event.key === "Home") siguiente = 0
    else if (event.key === "End") siguiente = opciones.length - 1
    else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      onCerrar(true)
      return
    } else if (event.key === "Tab") {
      onCerrar(false)
      return
    }
    if (siguiente === null) return
    event.preventDefault()
    opciones[siguiente]?.focus()
  }

  return (
    <div className="menu-inicio" onKeyDown={alPulsarTecla}>
      <div className="menu-inicio__cabecera">
        <LogoApp className="size-7" />
        <span>Mesa de debate IA</span>
      </div>
      <ul
        ref={listaRef}
        id={id}
        role="menu"
        aria-label="Menú Inicio"
        className="menu-inicio__lista"
      >
        {APPS_MENU.map((app) => (
          <li key={app} role="none">
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="menu-inicio__opcion"
              onClick={() => elegir(() => abrir(app))}
            >
              <IconoApp id={app} tamano={32} />
              {APPS[app].titulo}
            </button>
          </li>
        ))}
        <li role="separator" className="menu-inicio__separador" />
        <li role="none">
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="menu-inicio__opcion menu-inicio__opcion--pie"
            onClick={() => elegir(pedirNuevoDebate)}
          >
            <IconoApp id="debate" tamano={16} />
            Nuevo debate
          </button>
        </li>
        <li role="none">
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="menu-inicio__opcion menu-inicio__opcion--pie"
            onClick={() => elegir(tema.alternar)}
          >
            <IconoPixel
              icono={tema.oscuro ? "sol" : "luna"}
              className="size-5"
            />
            {tema.oscuro ? "Modo claro" : "Modo oscuro"}
          </button>
        </li>
        {/* Casillas como las del Panel de control: el menú sigue abierto para
            que se vea el cambio. */}
        <OpcionCasilla
          marcada={cursor.clasico}
          onCambiar={cursor.alternarClasico}
        >
          Cursor clásico
        </OpcionCasilla>
        <OpcionCasilla
          marcada={cursor.rastro}
          desactivada={!cursor.clasico}
          onCambiar={cursor.alternarRastro}
        >
          Rastro del puntero
        </OpcionCasilla>
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Barra de tareas (abajo)
// ---------------------------------------------------------------------------

function BarraTareas() {
  const { estado, activa, abrir, minimizar, ollama } = useEscritorio()
  const tema = useTema()
  const [menu, setMenu] = React.useState(false)
  const inicioRef = React.useRef<HTMLButtonElement>(null)
  const zonaRef = React.useRef<HTMLDivElement>(null)
  const idMenu = React.useId()

  // El menú se cierra al pulsar fuera.
  React.useEffect(() => {
    if (!menu) return
    const alPulsar = (event: PointerEvent) => {
      if (!zonaRef.current?.contains(event.target as Node)) setMenu(false)
    }
    document.addEventListener("pointerdown", alPulsar)
    return () => document.removeEventListener("pointerdown", alPulsar)
  }, [menu])

  return (
    <footer className="barra-tareas">
      <div ref={zonaRef} className="relative h-full">
        <button
          ref={inicioRef}
          type="button"
          className="boton-inicio"
          aria-haspopup="menu"
          aria-expanded={menu}
          aria-controls={menu ? idMenu : undefined}
          aria-label="Inicio"
          onClick={() => setMenu((abierto) => !abierto)}
        >
          <LogoApp className="size-[18px]" />
          <span aria-hidden="true" className="max-md:hidden">
            Inicio
          </span>
        </button>
        {menu && (
          <MenuInicio
            id={idMenu}
            onCerrar={(devolverFoco) => {
              setMenu(false)
              if (devolverFoco) inicioRef.current?.focus()
            }}
          />
        )}
      </div>

      <ul aria-label="Ventanas abiertas" className="tareas">
        {estado.orden.map((id) => {
          const v = estado.ventanas[id]
          const esActiva = activa === id
          const detalle = esActiva
            ? ", ventana activa"
            : v.minimizada
              ? ", minimizada"
              : ""
          return (
            <li key={id} className="min-w-0">
              <button
                id={`tarea-${id}`}
                type="button"
                className="tarea"
                aria-pressed={esActiva}
                aria-label={`${APPS[id].titulo}${detalle}`}
                title={APPS[id].titulo}
                // Si está activa, se minimiza; si no, se restaura y se enfoca.
                onClick={() => (esActiva ? minimizar(id) : abrir(id))}
              >
                <IconoDeApp id={id} tamano={16} />
                <span aria-hidden="true" className="truncate max-md:hidden">
                  {APPS[id].titulo}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="bandeja">
        <button
          type="button"
          onClick={tema.alternar}
          aria-label={tema.etiqueta}
          title={tema.etiqueta}
          className="bandeja__boton"
        >
          <IconoPixel icono={tema.oscuro ? "sol" : "luna"} className="size-4" />
        </button>
        <button
          id={ID_BANDEJA_OLLAMA}
          type="button"
          onClick={() => abrir("comprobar")}
          title="Comprobar Ollama"
          className="bandeja__boton max-md:hidden"
        >
          <PuntoOllama estado={ollama.estado} />
          <span aria-hidden="true">Ollama</span>
          <span className="sr-only">{TEXTO_OLLAMA[ollama.estado]}</span>
        </button>
        <Reloj />
      </div>
    </footer>
  )
}

// ---------------------------------------------------------------------------
// Iconos del escritorio y pegatinas
// ---------------------------------------------------------------------------

type IconoEscritorio = {
  id: (typeof APPS_MENU)[number] | "papelera"

  nombre: string
}

const ICONOS_ESCRITORIO: IconoEscritorio[] = [
  ...APPS_MENU.map((id) => ({ id, nombre: APPS[id].titulo })),
  { id: "papelera", nombre: "Papelera" },
]

// Clic = seleccionar; doble clic o Intro = abrir. En pantallas táctiles, un
// toque abre.
function IconosEscritorio({ oculto }: { oculto: boolean }) {
  const { abrir, movil } = useEscritorio()
  const [seleccionado, setSeleccionado] = React.useState<string | null>(null)
  const tactil = React.useRef(false)

  function abrirIcono(id: IconoEscritorio["id"]) {
    setSeleccionado(null)
    abrir(id)
  }

  return (
    <nav aria-label="Escritorio" className="iconos-escritorio" hidden={oculto}>
      <ul>
        {ICONOS_ESCRITORIO.map(({ id, nombre }) => (
          // La Papelera va en la esquina inferior derecha, como en XP.
          <li key={id} className={cn(id === "papelera" && "icono-papelera")}>
            <button
              type="button"
              className="icono-escritorio"
              aria-pressed={seleccionado === id}
              title={movil ? undefined : "Doble clic o Intro para abrir"}
              onPointerDown={(event) => {
                tactil.current = event.pointerType !== "mouse"
              }}
              onClick={(event) => {
                // detail === 0: lo ha pulsado el teclado.
                if (event.detail === 0 || tactil.current || movil)
                  abrirIcono(id)
                else setSeleccionado(id)
              }}
              onDoubleClick={() => abrirIcono(id)}
              onBlur={() => setSeleccionado(null)}
            >
              {/* Solo el de Expresiones (un avatar BoopFace) reacciona */}
              <span className="icono-escritorio__dibujo">
                <IconoApp
                  id={id}
                  tamano={48}
                  reaccionar={id === "expresiones"}
                />
              </span>
              <span className="etiqueta-escritorio">{nombre}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

// Decoración Y2K: una pegatina, siempre detrás de las ventanas y oculta a los
// lectores de pantalla. El rótulo verde de la ronda va dentro de la mesa de
// debate porque además informa.
function Pegatinas() {
  return (
    <div aria-hidden="true" className="pegatinas">
      <p className="pegatina-2000">2000</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// "Nuevo debate" del menú Inicio: "¿Empezar un debate nuevo?"
// ---------------------------------------------------------------------------

function DialogoNuevoDebate({ ref }: { ref: React.Ref<HTMLDialogElement> }) {
  const { abrir } = useEscritorio()
  const { nuevoDebate } = useDebate()
  return (
    <VentanaDialogo ref={ref} id="nuevo-debate" titulo="Nuevo debate">
      <div className="flex items-start gap-4 px-5 py-4">
        <IconoApp id="debate" tamano={48} />
        <div>
          <p className="font-semibold">¿Empezar un debate nuevo?</p>
          <p className="text-sm text-texto-suave">
            El actual sale de la mesa. Si ya había terminado, lo tienes en el
            Historial.
          </p>
        </div>
      </div>
      <form
        method="dialog"
        className="flex flex-wrap justify-end gap-3 px-5 pt-2 pb-4"
        onSubmit={(event) => {
          const boton = (event.nativeEvent as SubmitEvent).submitter
          if (boton?.getAttribute("value") !== "aceptar") return
          abrir("debate")
          // Después de que la ventana del debate esté a la vista.
          requestAnimationFrame(nuevoDebate)
        }}
      >
        <button value="cancelar" className="boton">
          Cancelar
        </button>
        <button value="aceptar" className="boton boton-principal">
          Aceptar
        </button>
      </form>
    </VentanaDialogo>
  )
}

// ---------------------------------------------------------------------------
// Escritorio
// ---------------------------------------------------------------------------

// El indicador de Ollama de la bandeja: el bocadillo apunta a él.
const ID_BANDEJA_OLLAMA = "bandeja-ollama"

const ESTADO_BOCADILLO = {
  "sin-comprobar": "sin-comprobar",
  comprobando: "sin-comprobar",
  conectado: "conectado",
  "sin-modelo": "sin-modelo",
  error: "desconectado",
} as const satisfies Record<string, EstadoBocadillo>

function medirArea(): Area {
  return {
    ancho: window.innerWidth,
    alto: window.innerHeight - ALTO_BARRA_TAREAS,
  }
}

function ContenidoApp({ id }: { id: IdApp }) {
  switch (id) {
    case "debate":
      return <Chat ventana="debate" />
    case "prueba":
      return <Chat ventana="prueba" />
    case "bienvenida":
      return <AppBienvenida />
    case "manual":
      return <AppManual />
    case "comprobar":
      return <AppComprobar />
    case "expresiones":
      return <AppExpresiones />
    case "historial":
      return <AppHistorial />
    case "papelera":
      return <VentanaPapelera />
  }
}

function AppHistorial() {
  const { abrir } = useEscritorio()
  return <VentanaHistorial mostrarVentanaDebate={() => abrir("debate")} />
}

function Ventanas() {
  const { estado } = useEscritorio()
  if (!estado.listo) return null
  return estado.orden.map((id) => (
    <Ventana key={id} id={id} sinRelleno={id === "debate" || id === "prueba"}>
      <ContenidoApp id={id} />
    </Ventana>
  ))
}

// Escritorio de la época de Windows XP: cada parte de la app es una ventana
// que se puede mover, minimizar, maximizar y cerrar. La mesa de debate es la
// principal: la más grande, centrada y delante.
export function Escritorio() {
  const [estado, dispatch] = React.useReducer(reducerVentanas, ESTADO_INICIAL)
  const movil = useConsulta(CONSULTA_MOVIL)
  const tema = useTema()
  const { estado: estadoOllama, mensaje, fallos, comprobar } = useOllama()
  const nuevoDebateRef = React.useRef<HTMLDialogElement>(null)
  const preferencias = usePreferenciasCursor()
  const { cursorClasico, setCursorClasico, rastroPuntero, setRastroPuntero } =
    preferencias

  // Al cargar: la mesa de debate y, como mucho, la Bienvenida. Con
  // ?app=prueba (o manual, expresiones…) se abre además esa ventana delante.
  React.useLayoutEffect(() => {
    const movilAhora = window.matchMedia(CONSULTA_MOVIL).matches
    let sinBienvenida = false
    try {
      sinBienvenida = localStorage.getItem(CLAVE_SIN_BIENVENIDA) === "1"
    } catch {}
    const app = new URLSearchParams(window.location.search).get("app")
    const abrir: IdApp[] = []
    if (!sinBienvenida && !movilAhora && app !== "bienvenida")
      abrir.push("bienvenida")
    abrir.push("debate")
    dispatch({
      tipo: "iniciar",
      area: medirArea(),
      abrir,
      delante: esIdApp(app) && app !== "debate" ? app : undefined,
    })

    // Si cambia el tamaño de la pantalla, las ventanas que se queden fuera
    // vuelven a la vista.
    const alCambiarTamano = () => dispatch({ tipo: "area", area: medirArea() })
    window.addEventListener("resize", alCambiarTamano)
    return () => window.removeEventListener("resize", alCambiarTamano)
  }, [])

  const activa = ventanaActiva(estado)
  const hayVisibles = estado.orden.some((id) => !estado.ventanas[id].minimizada)

  const valor = React.useMemo<ValorEscritorio>(
    () => ({
      estado,
      activa,
      movil,
      abrir: (id) => dispatch({ tipo: "abrir", id }),
      cerrar: (id) => dispatch({ tipo: "cerrar", id }),
      enfocar: (id) => dispatch({ tipo: "enfocar", id }),
      minimizar: (id) => dispatch({ tipo: "minimizar", id }),
      alternarMaximizar: (id) => dispatch({ tipo: "maximizar", id }),
      mover: (id, x, y) => dispatch({ tipo: "mover", id, x, y }),
      pedirNuevoDebate: () => nuevoDebateRef.current?.showModal(),
      cursor: {
        clasico: cursorClasico,
        alternarClasico: () => setCursorClasico((v) => !v),
        rastro: rastroPuntero,
        alternarRastro: () => setRastroPuntero((v) => !v),
      },
      ollama: {
        estado: estadoOllama,
        mensaje,
        comprobar: () => void comprobar(),
      },
    }),
    [
      estado,
      activa,
      movil,
      estadoOllama,
      mensaje,
      comprobar,
      cursorClasico,
      setCursorClasico,
      rastroPuntero,
      setRastroPuntero,
    ]
  )

  return (
    <ContextoEscritorio value={valor}>
      <DebateProvider>
        <div className={cn("escritorio", movil && "escritorio--movil")}>
          <Fondo
            tema={tema.montado ? (tema.oscuro ? "oscuro" : "claro") : null}
          />
          <h1 className="sr-only">Mesa de debate IA</h1>
          <Pegatinas />
          {/* En pantalla estrecha, los iconos son la pantalla de inicio: solo
              se ven sin ninguna ventana abierta. */}
          <IconosEscritorio oculto={movil && hayVisibles} />
          <main className="zona-ventanas">
            <Ventanas />
          </main>
          <BarraTareas />
          <BocadilloBandeja
            estadoOllama={ESTADO_BOCADILLO[estadoOllama]}
            fallos={fallos}
            abrirComprobar={() => dispatch({ tipo: "abrir", id: "comprobar" })}
            idIndicador={ID_BANDEJA_OLLAMA}
          />
          <DialogoNuevoDebate ref={nuevoDebateRef} />
          {/* Al final, para quedar por encima de todo */}
          {cursorClasico && <CursorRetro estela={rastroPuntero} />}
        </div>
      </DebateProvider>
    </ContextoEscritorio>
  )
}
