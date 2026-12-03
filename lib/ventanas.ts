// Sistema de ventanas del escritorio: qué apps hay, dónde está cada ventana y
// cuál va delante. Es un reducer puro: no sabe nada de React ni del DOM.

export type IdApp =
  | "debate"
  | "bienvenida"
  | "prueba"
  | "manual"
  | "comprobar"
  | "expresiones"
  | "historial"
  | "papelera"

export const ALTO_BARRA_TAREAS = 40
const ALTO_TITULO = 32
// Siempre queda a la vista al menos este trozo de la barra de título.
const TROZO_VISIBLE = 80

type App = {
  titulo: string
  ancho: number
  // null: la altura la decide el contenido.
  alto: number | null
  // Las ventanas de aviso se cierran con Esc.
  aviso?: boolean
}

export const APPS: Record<IdApp, App> = {
  debate: {
    titulo: "Mesa de debate IA",
    ancho: 1180,
    alto: 860,
  },
  bienvenida: {
    titulo: "Bienvenida",
    ancho: 420,
    alto: null,
    aviso: true,
  },
  prueba: {
    titulo: "Modo prueba · 28",
    ancho: 900,
    alto: 640,
  },
  manual: {
    titulo: "Cómo usar tu Ollama",
    ancho: 560,
    alto: 520,
  },
  comprobar: {
    titulo: "Comprobar Ollama",
    ancho: 440,
    alto: null,
    aviso: true,
  },
  expresiones: {
    titulo: "Expresiones",
    ancho: 640,
    alto: 560,
  },
  // Altura fija: la tabla hace scroll dentro y no estira la ventana. Anchas
  // porque Departure Mono es una letra ancha y la pregunta necesita sitio.
  historial: {
    titulo: "Historial",
    ancho: 980,
    alto: 520,
  },
  papelera: {
    titulo: "Papelera",
    ancho: 760,
    alto: 460,
  },
}

const IDS_APPS = Object.keys(APPS) as IdApp[]

export function esIdApp(valor: unknown): valor is IdApp {
  return typeof valor === "string" && Object.hasOwn(APPS, valor)
}

interface EstadoVentana {
  id: IdApp
  abierta: boolean
  minimizada: boolean
  maximizada: boolean
  // Posición (px) dentro del escritorio.
  x: number
  y: number
  ancho: number
  alto: number | null
  // Orden de apilado: la de z más alto va delante.
  z: number
  // Sube cada vez que la ventana se abre o se restaura a petición del
  // usuario: entonces el foco va a su primer control.
  foco: number
}

// Espacio libre para las ventanas: la pantalla menos la barra de tareas.
export type Area = { ancho: number; alto: number }

export interface EstadoEscritorio {
  ventanas: Record<IdApp, EstadoVentana>
  // Orden de los botones de la barra de tareas.
  orden: IdApp[]
  maxZ: number
  // Cuántas ventanas se han abierto en cascada.
  cascada: number
  area: Area
  // false hasta que se conoce el tamaño de la pantalla.
  listo: boolean
}

type Accion =
  | { tipo: "iniciar"; area: Area; abrir: IdApp[]; delante?: IdApp }
  | { tipo: "area"; area: Area }
  | { tipo: "abrir"; id: IdApp }
  | { tipo: "cerrar"; id: IdApp }
  | { tipo: "enfocar"; id: IdApp }
  | { tipo: "minimizar"; id: IdApp }
  | { tipo: "maximizar"; id: IdApp }
  | { tipo: "mover"; id: IdApp; x: number; y: number }

const limitar = (valor: number, min: number, max: number) =>
  Math.min(Math.max(valor, min), Math.max(min, max))

// Que la ventana nunca se pierda fuera de la pantalla.
export function limitarPosicion(
  x: number,
  y: number,
  ancho: number,
  area: Area
) {
  return {
    x: Math.round(
      limitar(x, -ancho + TROZO_VISIBLE, area.ancho - TROZO_VISIBLE)
    ),
    y: Math.round(limitar(y, 0, area.alto - ALTO_TITULO)),
  }
}

function recolocar(v: EstadoVentana, area: Area): EstadoVentana {
  const ancho = Math.min(v.ancho, Math.max(280, area.ancho - 16))
  const alto = v.alto === null ? null : Math.min(v.alto, area.alto - 8)
  return { ...v, ancho, alto, ...limitarPosicion(v.x, v.y, ancho, area) }
}

// La ventana del debate: centrada, ~75% del ancho y casi todo el alto.
function colocarDebate(area: Area) {
  const ancho = Math.round(
    Math.min(
      Math.max(area.ancho * 0.75, Math.min(area.ancho - 140, 900)),
      APPS.debate.ancho,
      area.ancho - 16
    )
  )
  const alto = Math.round(Math.min(area.alto - 48, APPS.debate.alto!))
  return {
    ancho,
    alto,
    x: Math.round((area.ancho - ancho) / 2),
    y: Math.max(0, Math.round((area.alto - alto) / 2)),
  }
}

// Las demás: nunca más grandes que la del debate y en cascada.
function colocarOtra(id: IdApp, estado: EstadoEscritorio) {
  const { area } = estado
  const debate = estado.ventanas.debate
  const app = APPS[id]
  const ancho = Math.min(app.ancho, debate.ancho, area.ancho - 32)
  const alto =
    app.alto === null
      ? null
      : Math.min(app.alto, debate.alto ?? app.alto, area.alto - 32)

  if (id === "bienvenida") {
    // Arriba a la derecha, detrás de la mesa de debate.
    return { ancho, alto, x: area.ancho - ancho - 16, y: 16 }
  }

  const paso = (estado.cascada % 6) * 32
  const x = Math.min(debate.x + 48 + paso, area.ancho - ancho - 8)
  const y = Math.min(debate.y + 40 + paso, area.alto - (alto ?? 320) - 8)
  return { ancho, alto, x: Math.max(0, x), y: Math.max(0, y) }
}

function ventanaVacia(id: IdApp): EstadoVentana {
  return {
    id,
    abierta: false,
    minimizada: false,
    maximizada: false,
    x: 0,
    y: 0,
    ancho: APPS[id].ancho,
    alto: APPS[id].alto,
    z: 0,
    foco: 0,
  }
}

export const ESTADO_INICIAL: EstadoEscritorio = {
  ventanas: Object.fromEntries(
    IDS_APPS.map((id) => [id, ventanaVacia(id)])
  ) as Record<IdApp, EstadoVentana>,
  orden: [],
  maxZ: 0,
  cascada: 0,
  area: { ancho: 1280, alto: 760 },
  listo: false,
}

function cambiar(
  estado: EstadoEscritorio,
  id: IdApp,
  cambios: Partial<EstadoVentana>
): EstadoEscritorio {
  return {
    ...estado,
    ventanas: {
      ...estado.ventanas,
      [id]: { ...estado.ventanas[id], ...cambios },
    },
  }
}

function alFrente(estado: EstadoEscritorio, id: IdApp): EstadoEscritorio {
  const v = estado.ventanas[id]
  if (v.z === estado.maxZ && v.z > 0) return estado
  const z = estado.maxZ + 1
  return { ...cambiar(estado, id, { z }), maxZ: z }
}

// Solo puede haber una ventana de cada app: si ya está abierta, se restaura y
// se pone delante.
function abrir(
  estado: EstadoEscritorio,
  id: IdApp,
  pedirFoco: boolean
): EstadoEscritorio {
  const v = estado.ventanas[id]
  const foco = pedirFoco ? v.foco + 1 : v.foco

  if (v.abierta) {
    return alFrente(cambiar(estado, id, { minimizada: false, foco }), id)
  }

  const sitio =
    id === "debate" ? colocarDebate(estado.area) : colocarOtra(id, estado)
  const siguiente: EstadoEscritorio = {
    ...cambiar(estado, id, {
      ...sitio,
      abierta: true,
      minimizada: false,
      maximizada: false,
      foco,
    }),
    orden: [...estado.orden.filter((o) => o !== id), id],
    cascada:
      id === "debate" || id === "bienvenida"
        ? estado.cascada
        : estado.cascada + 1,
  }
  return alFrente(siguiente, id)
}

export function reducerVentanas(
  estado: EstadoEscritorio,
  accion: Accion
): EstadoEscritorio {
  switch (accion.tipo) {
    case "iniciar": {
      let siguiente: EstadoEscritorio = {
        ...ESTADO_INICIAL,
        area: accion.area,
        listo: true,
      }
      // La del debate se coloca siempre: las demás se colocan respecto a ella.
      siguiente = cambiar(siguiente, "debate", colocarDebate(accion.area))
      for (const id of accion.abrir) siguiente = abrir(siguiente, id, false)
      if (accion.delante) siguiente = abrir(siguiente, accion.delante, true)
      return siguiente
    }

    case "area":
      return {
        ...estado,
        area: accion.area,
        ventanas: Object.fromEntries(
          IDS_APPS.map((id) => [
            id,
            recolocar(estado.ventanas[id], accion.area),
          ])
        ) as Record<IdApp, EstadoVentana>,
      }

    case "abrir":
      return abrir(estado, accion.id, true)

    case "cerrar":
      return {
        ...cambiar(estado, accion.id, {
          abierta: false,
          minimizada: false,
          maximizada: false,
        }),
        orden: estado.orden.filter((o) => o !== accion.id),
      }

    case "enfocar":
      return alFrente(estado, accion.id)

    case "minimizar":
      return cambiar(estado, accion.id, { minimizada: true })

    case "maximizar":
      return alFrente(
        cambiar(estado, accion.id, {
          maximizada: !estado.ventanas[accion.id].maximizada,
        }),
        accion.id
      )

    case "mover":
      return cambiar(estado, accion.id, { x: accion.x, y: accion.y })
  }
}

// Ventana activa: la de z más alto que no está minimizada.
export function ventanaActiva(estado: EstadoEscritorio): IdApp | null {
  let activa: EstadoVentana | null = null
  for (const id of IDS_APPS) {
    const v = estado.ventanas[id]
    if (!v.abierta || v.minimizada) continue
    if (!activa || v.z > activa.z) activa = v
  }
  return activa?.id ?? null
}
