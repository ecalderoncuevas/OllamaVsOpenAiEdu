"use client"

import type { BoopFace } from "boopface"
import Link from "next/link"
import * as React from "react"

import { Avatar, MiniCara, type Registrar } from "@/components/avatar"
import { EVENTO_NUEVO_DEBATE } from "@/components/contexto-escritorio"
import { BarraEstado } from "@/components/ollama-help"
import { Aviso, BotonesVentana, IconoApp } from "@/components/ventana"
import { moderateInBrowser } from "@/lib/browser-moderator"
import {
  DEFAULT_PROFILES,
  isModeration,
  MAX_QUESTION_LENGTH,
  MODELOS,
  ROUNDS,
  type DebateFailure,
  type DebateSuccess,
  type Modelo,
  type Moderation,
  type Profiles,
  type SpeakerId,
  type Turn,
  type Turno,
} from "@/lib/debate"
import { DEBATE_EJEMPLO, PREGUNTA_EJEMPLO } from "@/lib/debate-ejemplo"
import { etiquetaDe, type Expresion } from "@/lib/expresiones"
import { isProfileId, PROFILE_IDS, PROFILES } from "@/lib/profiles"
import { cn } from "@/lib/utils"

type Result = {
  question: string
  turns: Turn[]
  moderation: Moderation | null
}

// "debate": lo hace todo el servidor. "browser": solo la síntesis, con el
// Ollama de este equipo.
type Task = "debate" | "browser"

// Orden de los marcos de avatar: la moderadora arriba, como en MSN.
const MARCOS: Modelo[] = ["deepseek", "openai", "mistral"]

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const CONSULTA_MOVIMIENTO = "(prefers-reduced-motion: reduce)"

function suscribirMovimiento(avisar: () => void) {
  const consulta = window.matchMedia(CONSULTA_MOVIMIENTO)
  consulta.addEventListener("change", avisar)
  return () => consulta.removeEventListener("change", avisar)
}

function useMovimientoReducido() {
  return React.useSyncExternalStore(
    suscribirMovimiento,
    () => window.matchMedia(CONSULTA_MOVIMIENTO).matches,
    () => false
  )
}

function unirTurnos(result: Result | null): Turno[] {
  if (!result) return []
  return result.moderation ? [...result.turns, result.moderation] : result.turns
}

function etiquetaPersonalidad(personalidad: string) {
  if (isProfileId(personalidad)) return PROFILES[personalidad].label
  return personalidad === "moderadora" ? "Moderadora" : "Prueba"
}

function describir(turno: Turno) {
  return `${MODELOS[turno.modelo].name} (${etiquetaPersonalidad(turno.personalidad)}), ${etiquetaDe(turno.expresion)}`
}

// Cuenta las órdenes de cada avatar, para saber si llegó otra más nueva.
const ordenes = new WeakMap<BoopFace, number>()

// Espera a que el avatar esté dormido del todo (o a que pase el tiempo
// máximo, si otra expresión lo interrumpe).
function dormirDelTodo(avatar: BoopFace) {
  return new Promise<void>((resolve) => {
    const terminar = () => {
      avatar.removeEventListener("face-state", alCambiar)
      window.clearTimeout(limite)
      resolve()
    }
    const alCambiar = (event: CustomEvent<{ state: string }>) => {
      if (event.detail.state === "sleep") terminar()
    }
    const limite = window.setTimeout(terminar, 4500)
    avatar.addEventListener("face-state", alCambiar)
    void Promise.resolve(avatar.sleep()).catch(terminar)
  })
}

// Ejecuta avatar.play(). "wake" solo se ve si el avatar duerme, así que antes
// se duerme: la expresión sigue siendo la que eligió el modelo.
async function tocar(avatar: BoopFace, expresion: Expresion) {
  const orden = (ordenes.get(avatar) ?? 0) + 1
  ordenes.set(avatar, orden)
  // BoopFace también escucha el teclado: si la expresión empieza dentro del
  // mismo "keydown" de las flechas, lo toma como actividad y corta "sleep".
  await new Promise((resolve) => setTimeout(resolve, 0))
  if (ordenes.get(avatar) !== orden) return
  try {
    if (expresion === "wake") {
      await dormirDelTodo(avatar)
      // Mientras dormía se ha mostrado otro turno de este avatar.
      if (ordenes.get(avatar) !== orden) return
    }
    await avatar.play(expresion)
  } catch {
    // Una animación interrumpida por otra no es un error.
  }
}

function esCampoDeTexto(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  )
}

// ---------------------------------------------------------------------------
// Piezas de la ventana
// ---------------------------------------------------------------------------

function ProfileSelect({
  speaker,
  value,
  disabled,
  prueba,
  onChange,
}: {
  speaker: SpeakerId
  value: string
  disabled: boolean
  prueba: boolean
  onChange: (value: string) => void
}) {
  const { name } = MODELOS[speaker]
  return (
    <label className={cn(`modelo-${speaker}`, "selector")}>
      <span
        aria-hidden="true"
        className="size-3 shrink-0 rounded-[3px] bg-acento"
      />
      <span className="font-semibold text-acento">{name}</span>
      <span aria-hidden="true" className="text-texto-suave">
        ·
      </span>
      {prueba ? (
        <span className="text-sm">Prueba</span>
      ) : (
        <select
          value={value}
          disabled={disabled}
          aria-label={`Personalidad de ${name}`}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 cursor-pointer truncate rounded-md bg-transparent py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
        >
          {PROFILE_IDS.map((id) => (
            <option key={id} value={id} className="bg-crema text-texto">
              {PROFILES[id].label}
            </option>
          ))}
        </select>
      )}
    </label>
  )
}

// Marco de avatar al estilo "display picture" de MSN. El turno activo se marca
// con un borde y con texto, para no depender de la animación.
function MarcoAvatar({
  modelo,
  rol,
  activo,
  reducido,
  registrar,
}: {
  modelo: Modelo
  rol: string
  activo: boolean
  reducido: boolean
  registrar: Registrar
}) {
  const esModeradora = modelo === "deepseek"
  return (
    <li
      aria-current={activo ? "true" : undefined}
      className={cn(`modelo-${modelo}`, "marco")}
    >
      <span className="marco-foto">
        <Avatar modelo={modelo} reducido={reducido} registrar={registrar} />
      </span>
      <div className="marco-datos">
        <strong className="text-sm leading-tight text-acento md:text-base">
          {/* En pantalla estrecha no cabe "Turno activo": queda el punto y
              el borde del marco. */}
          {activo && (
            <span aria-hidden="true" className="md:hidden">
              ●{" "}
            </span>
          )}
          {MODELOS[modelo].name}
          {esModeradora && (
            <span className="md:hidden">
              {" "}
              <span aria-hidden="true">★</span>
              <span className="sr-only">Moderadora</span>
            </span>
          )}
        </strong>
        {esModeradora ? (
          <span className="hidden rounded-full bg-deepseek px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap text-sobre-acento md:inline-block">
            ★ Moderadora
          </span>
        ) : (
          <span className="hidden font-mono text-xs leading-tight text-texto-suave md:block">
            Debatiente · {rol}
          </span>
        )}
        <span
          className={cn(
            "hidden font-mono text-xs leading-tight font-semibold text-acento md:block",
            !activo && "invisible"
          )}
        >
          ● Turno activo
        </span>
      </div>
    </li>
  )
}

// Nombre · personalidad · expresión, encima de cada intervención. El nombre
// siempre va escrito: así se sabe quién habla sin mirar la cara.
function MetaTurno({
  turno,
  activo,
  className,
}: {
  turno: Turno
  activo: boolean
  className?: string
}) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-xs text-texto-suave",
        className
      )}
    >
      <strong className="font-semibold text-acento">
        {MODELOS[turno.modelo].name}
      </strong>
      <span aria-hidden="true">·</span>
      <span>{etiquetaPersonalidad(turno.personalidad)}</span>
      <span aria-hidden="true">·</span>
      <span>{etiquetaDe(turno.expresion)}</span>
      {activo && (
        <span className="rounded bg-acento px-1.5 py-px font-semibold text-sobre-acento">
          ● Turno activo
        </span>
      )}
    </p>
  )
}

// Margen para que el turno activo no quede debajo de las piezas fijas: en
// pantalla estrecha, la barra de menús y los avatares arriba, y la navegación
// y el Dock abajo; en escritorio, la pregunta.
const MARGEN_DESPLAZAMIENTO =
  "scroll-mt-44 scroll-mb-36 md:scroll-mt-28 md:scroll-mb-4"

function Burbuja({
  turno,
  numero,
  activo,
  onSelect,
  ref,
}: {
  turno: Turno
  numero: number
  activo: boolean
  onSelect: () => void
  ref: React.Ref<HTMLElement>
}) {
  // Lado fijo: OpenAI a la izquierda, Mistral a la derecha y DeepSeek centrada.
  const lado =
    turno.modelo === "openai"
      ? "izquierda"
      : turno.modelo === "mistral"
        ? "derecha"
        : "centro"

  return (
    <article
      ref={ref}
      aria-current={activo ? "step" : undefined}
      aria-label={`Turno ${numero}: ${describir(turno)}`}
      className={cn(
        `modelo-${turno.modelo}`,
        MARGEN_DESPLAZAMIENTO,
        "flex max-w-[85%] shrink-0 flex-col gap-1.5 md:max-w-[70%]",
        lado === "izquierda" && "items-start self-start",
        lado === "derecha" && "items-end self-end",
        lado === "centro" && "items-center self-center md:max-w-[60%]"
      )}
    >
      <header
        className={cn(
          "flex items-center gap-2",
          lado === "derecha" && "flex-row-reverse"
        )}
      >
        <MiniCara modelo={turno.modelo} />
        <MetaTurno
          turno={turno}
          activo={activo}
          className={cn(lado === "derecha" && "justify-end")}
        />
      </header>
      <div
        onClick={onSelect}
        className={cn(
          "burbuja px-4 py-3 leading-relaxed wrap-break-word whitespace-pre-wrap",
          lado === "izquierda" && "border-l-4 border-acento",
          lado === "derecha" && "border-r-4 border-acento",
          lado === "centro" && "border-t-4 border-acento"
        )}
      >
        {turno.texto}
      </div>
    </article>
  )
}

function Puntos({ titulo, puntos }: { titulo: string; puntos: string[] }) {
  return (
    <div className="rounded-xl px-4 py-3 shadow-hundido">
      <h3 className="mb-1 font-semibold">{titulo}</h3>
      <ul className="list-disc space-y-1 pl-5">
        {puntos.map((punto, index) => (
          <li key={index}>{punto}</li>
        ))}
      </ul>
    </div>
  )
}

// La conclusión es una ventana de sistema, distinta de las burbujas: ancho
// completo, barra de título XP y más relieve. Se encuentra de un vistazo.
function Conclusion({
  turno,
  numero,
  activo,
  onSelect,
  onNuevo,
  ref,
}: {
  turno: Moderation
  numero: number
  activo: boolean
  onSelect: () => void
  onNuevo?: () => void
  ref: React.Ref<HTMLElement>
}) {
  return (
    <Aviso
      ref={ref}
      titulo="Conclusión de la moderadora"
      icono="★"
      aria-current={activo ? "step" : undefined}
      aria-label={`Turno ${numero}: conclusión de ${describir(turno)}`}
      className={cn(
        "modelo-deepseek w-full shrink-0 shadow-relieve",
        MARGEN_DESPLAZAMIENTO,
        activo &&
          "outline-[3px] outline-offset-2 outline-deepseek outline-solid"
      )}
    >
      <div className="flex flex-col gap-3 p-4 md:p-5">
        <div
          className="flex cursor-pointer items-start gap-3"
          onClick={onSelect}
        >
          <MiniCara modelo="deepseek" />
          <div className="flex min-w-0 flex-col gap-1">
            <MetaTurno turno={turno} activo={activo} />
            {turno.texto && (
              <p className="font-medium wrap-break-word">{turno.texto}</p>
            )}
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Puntos titulo="Acuerdos" puntos={turno.agreements} />
          <Puntos titulo="Desacuerdos" puntos={turno.disagreements} />
        </div>
        <div className="rounded-xl border-l-4 border-deepseek bg-deepseek-bg px-4 py-3">
          <h3 className="font-semibold">Cuestión abierta</h3>
          <p>{turno.openQuestion}</p>
        </div>
        {onNuevo && (
          <button
            type="button"
            onClick={onNuevo}
            className="boton boton-principal self-end"
          >
            Nuevo debate
          </button>
        )}
      </div>
    </Aviso>
  )
}

function Escribiendo({ tarea }: { tarea: Task }) {
  const debate = tarea === "debate"
  return (
    <div
      role="status"
      className={cn(
        "flex shrink-0 flex-col gap-1.5",
        debate ? "items-start self-start" : "items-center self-center"
      )}
    >
      <div className="flex items-center gap-2">
        <MiniCara modelo={debate ? "openai" : "deepseek"} />
        <p className="font-mono text-xs text-texto-suave">
          {debate
            ? "OpenAI y Mistral están escribiendo…"
            : "DeepSeek está escribiendo la conclusión…"}
        </p>
      </div>
      <div
        aria-hidden="true"
        className="escribiendo flex w-fit gap-2 rounded-xl px-4 py-3.5 shadow-relieve-sm"
      >
        <span />
        <span />
        <span />
      </div>
      <p className="max-w-sm text-xs text-texto-suave">
        {debate
          ? `${ROUNDS} rondas cada uno y después la conclusión. Puede tardar uno o dos minutos.`
          : "Con el Ollama de tu equipo. Si el navegador pide permiso, acéptalo."}
      </p>
    </div>
  )
}

function Bienvenida() {
  return (
    <Aviso titulo="Bienvenida" className="m-auto w-full max-w-lg shrink-0">
      <div className="flex flex-col gap-3 p-4 md:p-5">
        <p>
          Elige las personalidades y escribe una pregunta. OpenAI y Mistral
          debatirán {ROUNDS} rondas, y DeepSeek moderará y sacará la conclusión
          con el Ollama de tu equipo.
        </p>
        <p className="text-sm text-texto-suave">
          En cada turno, el propio modelo elige la expresión de su avatar. Son
          IA: pueden equivocarse y sus opiniones son parte del debate.
        </p>
        <Link href="/prueba" className="boton self-start">
          Probar las 28 expresiones
        </Link>
      </div>
    </Aviso>
  )
}

// ---------------------------------------------------------------------------
// Mesa de debate: el mismo componente para el debate real y el modo prueba
// ---------------------------------------------------------------------------

function Chat({ prueba = false }: { prueba?: boolean }) {
  const reducido = useMovimientoReducido()
  const [profiles, setProfiles] = React.useState<Profiles>(DEFAULT_PROFILES)
  const [input, setInput] = React.useState("")
  const [result, setResult] = React.useState<Result | null>(null)
  const [pending, setPending] = React.useState<Task | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  // Se ha pulsado "Debatir" sin escribir nada.
  const [vacia, setVacia] = React.useState(false)
  // El debate ha terminado, pero el servidor no ha podido usar Ollama.
  const [canUseBrowser, setCanUseBrowser] = React.useState(false)
  // Turno que se está viendo.
  const [indice, setIndice] = React.useState(0)

  const abortRef = React.useRef<AbortController | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const avataresRef = React.useRef<Partial<Record<Modelo, BoopFace>>>({})
  // Expresión que llegó antes de que su avatar estuviera listo.
  const pendientesRef = React.useRef<Partial<Record<Modelo, Expresion>>>({})
  const esperandoRef = React.useRef(new Set<Modelo>())
  const burbujasRef = React.useRef<(HTMLElement | null)[]>([])
  const desplazarRef = React.useRef(false)

  // Solo cambia de dónde salen los turnos.
  const question = prueba ? PREGUNTA_EJEMPLO : result?.question
  const turnos: Turno[] = prueba ? DEBATE_EJEMPLO : unirTurnos(result)
  const activo: Turno | undefined = turnos[indice]

  React.useEffect(() => () => abortRef.current?.abort(), [])

  const registrar = React.useCallback<Registrar>((modelo, avatar) => {
    if (!avatar) {
      delete avataresRef.current[modelo]
      return
    }
    avataresRef.current[modelo] = avatar
    const expresion = pendientesRef.current[modelo]
    if (expresion) {
      delete pendientesRef.current[modelo]
      void tocar(avatar, expresion)
    }
  }, [])

  // Reproduce la expresión del turno en el avatar de SU modelo.
  const reproducir = React.useCallback((turno: Turno) => {
    const avatar = avataresRef.current[turno.modelo]
    if (!avatar) {
      pendientesRef.current[turno.modelo] = turno.expresion
      return
    }
    void tocar(avatar, turno.expresion)
  }, [])

  // Muestra un turno: lo marca como activo, reproduce su expresión y lo lleva
  // a la vista. Lo usan los botones, el teclado y la llegada de resultados.
  function mostrar(i: number, lista: Turno[] = turnos) {
    const turno = lista[i]
    if (!turno) return
    desplazarRef.current = true
    setIndice(i)
    reproducir(turno)
  }

  // Lleva a la vista el turno activo cuando ya está pintado.
  React.useEffect(() => {
    if (!desplazarRef.current) return
    desplazarRef.current = false
    burbujasRef.current[indice]?.scrollIntoView({
      block: "nearest",
      behavior: reducido ? "auto" : "smooth",
    })
  }, [indice, turnos.length, reducido])

  // En el modo prueba, el primer turno se muestra al abrir la página.
  React.useEffect(() => {
    if (prueba) reproducir(DEBATE_EJEMPLO[0])
  }, [prueba, reproducir])

  // Flechas ← → para recorrer los turnos, si no se está escribiendo.
  const alPulsarTecla = React.useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return
    if (esCampoDeTexto(event.target) || document.querySelector("dialog[open]"))
      return
    if (event.key === "ArrowRight") {
      event.preventDefault()
      mostrar(indice + 1)
    } else if (event.key === "ArrowLeft") {
      event.preventDefault()
      mostrar(indice - 1)
    }
  })

  React.useEffect(() => {
    const escuchar = (event: KeyboardEvent) => alPulsarTecla(event)
    window.addEventListener("keydown", escuchar)
    return () => window.removeEventListener("keydown", escuchar)
  }, [])

  // "Nuevo debate" desde la barra de menús, el Dock o la Papelera.
  const alPedirNuevoDebate = React.useEffectEvent(() => nuevoDebate())

  React.useEffect(() => {
    const escuchar = () => alPedirNuevoDebate()
    window.addEventListener(EVENTO_NUEVO_DEBATE, escuchar)
    return () => window.removeEventListener(EVENTO_NUEVO_DEBATE, escuchar)
  }, [])

  // Mientras se espera una respuesta, los avatares que trabajan esperan. No es
  // la expresión de ningún turno: esa siempre la elige el modelo.
  function esperar(modelos: Modelo[]) {
    for (const modelo of modelos) {
      esperandoRef.current.add(modelo)
      void avataresRef.current[modelo]
        ?.startWaiting({ variant: "spin" })
        .catch(() => {})
    }
  }

  function pararEspera() {
    for (const modelo of esperandoRef.current) {
      avataresRef.current[modelo]?.stopWaiting()
    }
    esperandoRef.current.clear()
  }

  // Ejecuta una tarea que se puede detener y, si falla, muestra el error.
  async function run(
    task: Task,
    action: (signal: AbortSignal) => Promise<void>
  ) {
    const controller = new AbortController()
    abortRef.current = controller
    setPending(task)
    setError(null)

    try {
      await action(controller.signal)
    } catch (cause) {
      if (controller.signal.aborted) return
      pararEspera()
      setError(
        cause instanceof Error && !(cause instanceof TypeError)
          ? cause.message
          : "Se perdió la conexión con el servidor."
      )
    } finally {
      if (!controller.signal.aborted) setPending(null)
    }
  }

  function stop() {
    abortRef.current?.abort()
    pararEspera()
    setPending(null)
  }

  // El navegador pide la síntesis directamente al Ollama de este equipo y el
  // servidor la valida.
  async function moderateHere(
    question: string,
    turns: Turn[],
    signal: AbortSignal
  ) {
    esperar(["deepseek"])
    const moderation = await moderateInBrowser(question, turns, signal)
    if (signal.aborted) return

    pararEspera()
    setResult({ question, turns, moderation })
    setCanUseBrowser(false)
    setInput("")
    // La conclusión llega la última: se muestra en cuanto está lista.
    mostrar(turns.length, [...turns, moderation])
  }

  function startDebate() {
    const question = input.trim()
    if (pending) return
    // "Debatir" nunca está desactivado: si falta la pregunta, se avisa.
    if (!question) {
      setVacia(true)
      inputRef.current?.focus()
      return
    }

    setResult({ question, turns: [], moderation: null })
    setIndice(0)
    setCanUseBrowser(false)
    esperar(["openai", "mistral"])

    void run("debate", async (signal) => {
      const response = await fetch("/api/debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, profiles }),
        signal,
      })
      const data = (await response.json().catch(() => null)) as
        DebateSuccess | DebateFailure | null
      if (signal.aborted) return

      // Si Vercel corta la petición, la respuesta no tiene nuestro formato.
      if (!data || !("turns" in data)) {
        throw new Error(`El servidor ha devuelto un error ${response.status}.`)
      }

      // Llega todo el debate de una vez: solo se reproduce la expresión del
      // turno que se muestra, empezando por el primero.
      const { turns, moderation } = data
      const nuevo = { question, turns, moderation }
      pararEspera()
      setResult(nuevo)
      mostrar(0, unirTurnos(nuevo))

      if (!("error" in data)) {
        setInput("")
        return
      }

      const { stage, code, message } = data.error
      setCanUseBrowser(stage === "ollama")

      // En Vercel, la síntesis se pide automáticamente desde el navegador.
      // Con cualquier otro fallo, se muestra el error del servidor.
      if (stage !== "ollama" || code !== "not_configured") {
        throw new Error(message)
      }
      setPending("browser")
      await moderateHere(question, turns, signal)
    })
  }

  function startBrowserModeration() {
    if (!result || pending) return

    const { question, turns } = result
    void run("browser", (signal) => moderateHere(question, turns, signal))
  }

  // Borra el debate actual (también si aún se está generando).
  function nuevoDebate() {
    if (pending) stop()
    setResult(null)
    setIndice(0)
    setError(null)
    setVacia(false)
    setCanUseBrowser(false)
    for (const avatar of Object.values(avataresRef.current)) avatar?.reset()
    inputRef.current?.focus()
  }

  let vs = `VS · ${ROUNDS} rondas`
  if (prueba) vs = `Prueba · ${turnos.length} turnos`
  else if (activo && isModeration(activo)) vs = "Conclusión"
  else if (activo && "ronda" in activo)
    vs = `VS · Ronda ${activo.ronda}/${ROUNDS}`
  else if (pending === "debate") vs = "VS · debatiendo…"

  function rolDe(modelo: Modelo) {
    if (modelo === "deepseek") return "Moderadora"
    return prueba ? "Prueba" : PROFILES[profiles[modelo]].label
  }

  return (
    <section
      aria-labelledby="titulo-mesa"
      className="tarjeta flex w-full flex-col md:h-[calc(100dvh-var(--alto-menus)-12px-var(--alto-dock))] md:min-h-[600px] md:w-[min(92vw,1200px)] lg:w-[min(82vw,1200px)]"
    >
      {/* Barra de título estilo XP */}
      <header className="barra-xp">
        <IconoApp />
        <h1 id="titulo-mesa" className="truncate">
          Mesa de debate IA
        </h1>
        {prueba && (
          <span className="pegatina-verde text-base">MODO PRUEBA</span>
        )}
        <span className="flex-1" />
        {prueba && (
          <Link href="/" className="boton-xp">
            Salir<span className="max-sm:sr-only"> del modo prueba</span>
          </Link>
        )}
        <BotonesVentana className="max-md:hidden" />
      </header>

      {/* Personalidades y rótulo de la ronda */}
      <div className="grid gap-2 border-b border-linea p-3 md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-5 md:px-4">
        {(["openai", "mistral"] as const).map((speaker, i) => (
          <React.Fragment key={speaker}>
            {i === 1 && (
              <p className="pegatina-verde justify-self-center">{vs}</p>
            )}
            <ProfileSelect
              speaker={speaker}
              value={profiles[speaker]}
              disabled={pending !== null}
              prueba={prueba}
              onChange={(value) => {
                if (!isProfileId(value)) return
                setProfiles((current) => ({ ...current, [speaker]: value }))
              }}
            />
          </React.Fragment>
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3 md:grid md:min-h-0 md:grid-cols-[minmax(0,1fr)_210px] md:gap-4 md:p-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        {/* Marcos de avatar: columna a la derecha en escritorio y fila fija
            arriba en pantalla estrecha. */}
        <aside
          aria-label="Participantes"
          className="sticky top-[var(--alto-menus)] z-20 -mx-3 -mt-3 bg-crema px-3 py-2.5 shadow-[0_8px_8px_-8px_var(--sombra-oscura)] md:static md:order-last md:m-0 md:overflow-y-auto md:p-2.5 md:shadow-none"
        >
          <ul className="marcos">
            {MARCOS.map((modelo) => (
              <MarcoAvatar
                key={modelo}
                modelo={modelo}
                rol={rolDe(modelo)}
                activo={activo?.modelo === modelo}
                reducido={reducido}
                registrar={registrar}
              />
            ))}
          </ul>
        </aside>

        {/* Conversación */}
        <div
          role="log"
          aria-label="Debate"
          aria-busy={pending !== null}
          className="trama flex min-h-[50dvh] flex-col gap-5 rounded-xl p-3 shadow-hundido md:min-h-0 md:overflow-y-auto md:p-4"
        >
          {!question && <Bienvenida />}

          {question && (
            <Aviso
              titulo="Pregunta del debate"
              icono="?"
              className="shrink-0 md:sticky md:-top-4 md:z-10"
            >
              <p className="px-4 py-3 text-lg font-semibold wrap-break-word md:px-5">
                {question}
              </p>
            </Aviso>
          )}

          {turnos.map((turno, i) => {
            const props = {
              numero: i + 1,
              activo: i === indice,
              onSelect: () => mostrar(i),
              ref: (el: HTMLElement | null) => {
                burbujasRef.current[i] = el
              },
            }
            return isModeration(turno) ? (
              <Conclusion
                key={`${i}-conclusion`}
                turno={turno}
                onNuevo={prueba ? undefined : nuevoDebate}
                {...props}
              />
            ) : (
              <Burbuja key={`${i}-${turno.modelo}`} turno={turno} {...props} />
            )
          })}

          {pending && <Escribiendo tarea={pending} />}
        </div>
      </div>

      {/* El turno activo, también para lectores de pantalla. */}
      <p aria-live="polite" className="sr-only">
        {activo
          ? `Turno ${indice + 1} de ${turnos.length}: ${describir(activo)}`
          : ""}
      </p>

      {/* Navegación por turnos: solo cuando hay turnos */}
      {turnos.length > 0 && (
        <nav
          aria-label="Turnos del debate"
          className="sticky bottom-[var(--alto-dock)] z-20 flex items-center gap-3 border-t border-linea bg-crema px-3 py-2 md:static md:px-4"
        >
          <div className="grid w-full grid-cols-[1fr_auto_1fr_auto] items-center gap-2 text-sm md:flex md:w-auto md:text-base">
            <button
              type="button"
              className="boton"
              aria-keyshortcuts="ArrowLeft"
              disabled={indice <= 0}
              onClick={() => mostrar(indice - 1)}
            >
              ◀ Anterior
            </button>
            <p className="text-center font-mono text-xs whitespace-nowrap md:w-32">
              <span className="max-sm:hidden">Turno </span>
              {indice + 1} de {turnos.length}
            </p>
            <button
              type="button"
              className="boton"
              aria-keyshortcuts="ArrowRight"
              disabled={indice >= turnos.length - 1}
              onClick={() => mostrar(indice + 1)}
            >
              Siguiente ▶
            </button>
            <button
              type="button"
              className="boton"
              disabled={!activo}
              onClick={() => activo && reproducir(activo)}
            >
              <span aria-hidden="true">↻</span>
              <span className="max-sm:sr-only">Repetir expresión</span>
            </button>
          </div>
          <span className="ml-auto hidden font-mono text-xs text-texto-suave lg:block">
            Usa ← → para moverte
          </span>
        </nav>
      )}

      {(error || (canUseBrowser && !pending)) && (
        <div className="flex flex-wrap items-center gap-3 border-t border-linea px-3 py-2 md:px-4">
          <p
            role="alert"
            className="min-w-60 flex-1 text-sm font-medium text-mistral"
          >
            {error ?? "Falta la síntesis de DeepSeek."}
          </p>
          {canUseBrowser && (
            <button
              type="button"
              onClick={startBrowserModeration}
              className="boton text-sm"
            >
              Moderar con el Ollama de este equipo
            </button>
          )}
        </div>
      )}

      {/* Pregunta y botón Debatir */}
      {prueba ? (
        <p className="border-t border-linea px-3 py-3 text-sm md:px-4">
          Debate de ejemplo: un turno por cada una de las 28 expresiones,
          repartidos entre los tres avatares, un turno con una expresión que no
          existe y la conclusión. Usa la misma lógica que un debate real.
        </p>
      ) : (
        <form
          noValidate
          className="border-t border-linea px-3 py-3 md:px-4"
          onSubmit={(event) => {
            event.preventDefault()
            startDebate()
          }}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
            <input
              ref={inputRef}
              type="text"
              autoComplete="off"
              value={input}
              onChange={(event) => {
                setInput(event.target.value)
                setVacia(false)
              }}
              maxLength={MAX_QUESTION_LENGTH}
              placeholder="Escribe una pregunta para el debate…"
              aria-label="Pregunta para el debate"
              aria-invalid={vacia || undefined}
              aria-describedby={vacia ? "aviso-pregunta" : undefined}
              className="campo flex-1"
            />
            {/* Las key evitan que un doble clic en "Debatir" pulse "Detener". */}
            {pending ? (
              <button
                key="stop"
                type="button"
                onClick={stop}
                className="boton h-12 px-6"
              >
                Detener
              </button>
            ) : (
              <button
                key="start"
                type="submit"
                className="boton boton-principal h-12 px-8"
              >
                Debatir
              </button>
            )}
          </div>
          {vacia && (
            <p
              id="aviso-pregunta"
              role="alert"
              className="mt-2 text-sm font-medium text-mistral"
            >
              Escribe una pregunta primero.
            </p>
          )}
        </form>
      )}

      <BarraEstado />
    </section>
  )
}

export { Chat }
