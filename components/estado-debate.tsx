"use client"

import * as React from "react"

import { useMovimientoReducido } from "@/components/contexto-escritorio"
import {
  useReproduccionDebate,
  type ReproduccionDebate,
} from "@/hooks/useReproduccionDebate"
import { moderateInBrowser } from "@/lib/browser-moderator"
import { conReloj } from "@/lib/cargando"
import {
  DEFAULT_PROFILES,
  isModeration,
  type DebateFailure,
  type DebateSuccess,
  type Moderation,
  type Profiles,
  type SpeakerId,
  type Turn,
  type Turno,
} from "@/lib/debate"
import {
  actualizarTurnos,
  EVENTO_ABRIR,
  guardarDebate,
  tomarDebatePendiente,
  type DebateGuardado,
} from "@/lib/historial"
import { isProfileId, PROFILES, type ProfileId } from "@/lib/profiles"

// El debate real vive aquí, fuera de su ventana: cerrar o minimizar la ventana
// no lo borra, y una petición en marcha sigue hasta el final. La reproducción
// turno a turno también vive aquí: con la ventana cerrada o minimizada se
// queda esperando (el texto animado no termina hasta que se ve).

type Result = {
  question: string
  turns: Turn[]
  moderation: Moderation | null
}

// "debate": lo hace todo el servidor. "browser": solo la síntesis, con el
// Ollama de este equipo.
type Task = "debate" | "browser"

function unirTurnos(result: Result | null): Turno[] {
  if (!result) return []
  return result.moderation ? [...result.turns, result.moderation] : result.turns
}

type EstadoDebate = {
  profiles: Profiles
  setProfile: (speaker: SpeakerId, id: ProfileId) => void
  input: string
  setInput: (valor: string) => void
  // Se ha pulsado "Debatir" sin escribir nada.
  vacia: boolean
  result: Result | null
  turnos: Turno[]
  pending: Task | null
  error: string | null
  // El debate ha terminado, pero el servidor no ha podido usar Ollama.
  canUseBrowser: boolean
  // Turnos uno a uno: visibles, activo, "escribiendo…", Siguiente/Anterior.
  reproduccion: ReproduccionDebate
  // La ventana del debate da aquí la función que mueve sus avatares (null al
  // cerrarse).
  registrarReproductor: (reproducir: ((turno: Turno) => void) | null) => void
  // Debate abierto desde el Historial (modo lectura) o null.
  lectura: DebateGuardado | null
  // Sube con "Nuevo debate": la ventana devuelve los avatares al reposo.
  reinicio: number
  // Devuelve false si falta la pregunta.
  startDebate: () => boolean
  startBrowserModeration: () => void
  stop: () => void
  nuevoDebate: () => void
}

const ContextoDebate = React.createContext<EstadoDebate | null>(null)

export function useDebate() {
  const debate = React.use(ContextoDebate)
  if (!debate) throw new Error("Falta <DebateProvider> alrededor de la mesa.")
  return debate
}

export function DebateProvider({ children }: { children: React.ReactNode }) {
  const [profiles, setProfiles] = React.useState<Profiles>(DEFAULT_PROFILES)
  const [input, setInputState] = React.useState("")
  const [vacia, setVacia] = React.useState(false)
  const [result, setResult] = React.useState<Result | null>(null)
  const [pending, setPending] = React.useState<Task | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [canUseBrowser, setCanUseBrowser] = React.useState(false)
  const [reinicio, setReinicio] = React.useState(0)
  // Sube con cada debate nuevo: la reproducción vuelve a empezar.
  const [claveDebate, setClaveDebate] = React.useState(0)
  const [lectura, setLectura] = React.useState<DebateGuardado | null>(null)
  // id en el Historial del debate que está en la mesa (para añadirle la
  // conclusión si llega más tarde).
  const guardadoRef = React.useRef<string | null>(null)

  const abortRef = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => abortRef.current?.abort(), [])

  const reproductorRef = React.useRef<((turno: Turno) => void) | null>(null)
  const registrarReproductor = React.useCallback(
    (reproducir: ((turno: Turno) => void) | null) => {
      reproductorRef.current = reproducir
    },
    []
  )
  const reproducir = React.useCallback((turno: Turno) => {
    reproductorRef.current?.(turno)
  }, [])

  const turnos = React.useMemo(() => unirTurnos(result), [result])
  const reproduccion = useReproduccionDebate({
    turnos,
    claveDebate,
    reproducir,
    reducido: useMovimientoReducido(),
    todoVisible: lectura !== null,
  })

  // Abre un debate del Historial en modo lectura: todos los turnos completos,
  // el primero activo y las personalidades de ese debate (bloqueadas).
  function abrirGuardado(guardado: DebateGuardado) {
    if (pending) stop()
    const turns = guardado.turnos.filter((t) => !isModeration(t)) as Turn[]
    const moderation = guardado.turnos.find(isModeration) ?? null
    setResult({ question: guardado.pregunta, turns, moderation })
    setLectura(guardado)
    guardadoRef.current = guardado.id
    const openai = turns.find((t) => t.modelo === "openai")?.personalidad
    const mistral = turns.find((t) => t.modelo === "mistral")?.personalidad
    if (isProfileId(openai) && isProfileId(mistral)) {
      setProfiles({ openai, mistral })
    }
    setClaveDebate((c) => c + 1)
    setError(null)
    setVacia(false)
    setCanUseBrowser(false)
  }

  // La ventana Historial pide "abre este debate" con un evento. El estado del
  // debate siempre está montado, así que da igual si la ventana del debate
  // está cerrada: se abre y ya lo muestra.
  const alPedirAbrir = React.useEffectEvent(() => {
    const guardado = tomarDebatePendiente()
    if (guardado) abrirGuardado(guardado)
  })
  React.useEffect(() => {
    const escuchar = () => alPedirAbrir()
    window.addEventListener(EVENTO_ABRIR, escuchar)
    return () => window.removeEventListener(EVENTO_ABRIR, escuchar)
  }, [])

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
      // Reloj de arena mientras se espera a los modelos (además del aviso
      // dentro de la ventana, que es el que ven el teclado y los lectores).
      await conReloj(action(controller.signal))
    } catch (cause) {
      if (controller.signal.aborted) return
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
    setPending(null)
  }

  // El navegador pide la síntesis directamente al Ollama de este equipo y el
  // servidor la valida.
  async function moderateHere(
    question: string,
    turns: Turn[],
    signal: AbortSignal
  ) {
    const moderation = await moderateInBrowser(question, turns, signal)
    if (signal.aborted) return

    setPending(null)
    setCanUseBrowser(false)
    // La conclusión llega la última: sale cuando le toque, tras los demás.
    setResult({ question, turns, moderation })
    // Y se añade al debate guardado en el Historial.
    if (guardadoRef.current) {
      actualizarTurnos(guardadoRef.current, [...turns, moderation])
    }
  }

  function startDebate() {
    const question = input.trim()
    if (pending) return true
    // "Debatir" nunca está desactivado: si falta la pregunta, se avisa.
    if (!question) {
      setVacia(true)
      return false
    }

    // La pregunta pasa a la franja de arriba y el input se vacía. Si se
    // estaba viendo un debate guardado, se sale del modo lectura.
    setLectura(null)
    guardadoRef.current = null
    setResult({ question, turns: [], moderation: null })
    setInputState("")
    setClaveDebate((c) => c + 1)
    setCanUseBrowser(false)

    void run("debate", async (signal) => {
      let data: DebateSuccess | DebateFailure | null = null
      try {
        const response = await fetch("/api/debate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, profiles }),
          signal,
        })
        data = (await response.json().catch(() => null)) as
          DebateSuccess | DebateFailure | null
        if (signal.aborted) return

        // Si Vercel corta la petición, la respuesta no tiene nuestro formato.
        if (!data || !("turns" in data)) {
          throw new Error(
            `El servidor ha devuelto un error ${response.status}.`
          )
        }
      } catch (cause) {
        // Sin debate: la pregunta vuelve al input para reintentar (si no se
        // ha escrito otra mientras tanto).
        if (!signal.aborted) setInputState((actual) => actual || question)
        throw cause
      }

      // Llega todo el debate de una vez: los turnos salen uno a uno y cada
      // expresión se reproduce cuando se muestra su turno.
      const { turns, moderation } = data
      setPending(null)
      setResult({ question, turns, moderation })

      // Debate terminado (con conclusión o pendiente solo de la de Ollama):
      // al Historial de este navegador. Si ha fallado OpenAI o Mistral, no.
      const terminado = !("error" in data) || data.error.stage === "ollama"
      if (terminado && turns.length > 0) {
        guardadoRef.current =
          guardarDebate({
            pregunta: question,
            personalidadOpenAI: PROFILES[profiles.openai].label,
            personalidadMistral: PROFILES[profiles.mistral].label,
            turnos: moderation ? [...turns, moderation] : turns,
          })?.id ?? null
      }

      if (!("error" in data)) return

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
    return true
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
    setLectura(null)
    guardadoRef.current = null
    setClaveDebate((c) => c + 1)
    setError(null)
    setVacia(false)
    setCanUseBrowser(false)
    setReinicio((r) => r + 1)
  }

  const valor: EstadoDebate = {
    profiles,
    setProfile: (speaker, id) =>
      setProfiles((actual) => ({ ...actual, [speaker]: id })),
    input,
    setInput: (valor) => {
      setInputState(valor)
      setVacia(false)
    },
    vacia,
    result,
    turnos,
    pending,
    error,
    canUseBrowser,
    reproduccion,
    registrarReproductor,
    lectura,
    reinicio,
    startDebate,
    startBrowserModeration,
    stop,
    nuevoDebate,
  }

  return <ContextoDebate value={valor}>{children}</ContextoDebate>
}
