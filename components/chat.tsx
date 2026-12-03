"use client"

import type { BoopFace } from "boopface"
import * as React from "react"

import { Avatar, MiniCara, type Registrar } from "@/components/avatar"
import Escribiendo from "@/components/debate/Escribiendo"
import FranjaPregunta from "@/components/debate/FranjaPregunta"
import TextoTurno from "@/components/debate/TextoTurno"
import {
  useEscritorio,
  useMovimientoReducido,
} from "@/components/contexto-escritorio"
import { useDebate } from "@/components/estado-debate"
import { BarraEstado } from "@/components/ollama-help"
import { SelectorPersonalidad } from "@/components/selector-personalidad"
import { Aviso } from "@/components/ventana"
import { useReproduccionDebate } from "@/hooks/useReproduccionDebate"
import {
  isModeration,
  MAX_QUESTION_LENGTH,
  MODELOS,
  ROUNDS,
  type Modelo,
  type Moderation,
  type Turno,
} from "@/lib/debate"
import { DEBATE_EJEMPLO, PREGUNTA_EJEMPLO } from "@/lib/debate-ejemplo"
import { etiquetaDe, type Expresion } from "@/lib/expresiones"
import { formatearFecha } from "@/lib/historial"
import { isProfileId, PROFILES } from "@/lib/profiles"
import { cn } from "@/lib/utils"

// Orden de los marcos de avatar: la moderadora arriba, como en MSN.
const MARCOS: Modelo[] = ["deepseek", "openai", "mistral"]

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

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

// Lleva un elemento a la vista moviendo solo la zona que tiene scroll (la de
// los mensajes en una ventana ancha o el cuerpo de la ventana en una
// estrecha). scrollIntoView moverá también la ventana, que tiene
// overflow: hidden, y su barra de título se saldría por arriba.
function desplazarDentro(
  el: HTMLElement | null | undefined,
  donde: "inicio" | "cerca",
  suave: boolean
) {
  if (!el) return
  let zona = el.parentElement
  while (zona && !/auto|scroll/.test(getComputedStyle(zona).overflowY)) {
    zona = zona.parentElement
  }
  if (!zona) return
  const estilo = getComputedStyle(el)
  const caja = el.getBoundingClientRect()
  const marco = zona.getBoundingClientRect()
  const arriba =
    caja.top - marco.top - (parseFloat(estilo.scrollMarginTop) || 0)
  const abajo =
    caja.bottom - marco.bottom + (parseFloat(estilo.scrollMarginBottom) || 0)
  let cambio = 0
  if (donde === "inicio") cambio = arriba
  else if (arriba < 0) cambio = arriba
  else if (abajo > 0) cambio = Math.min(abajo, arriba)
  if (Math.abs(cambio) < 1) return
  zona.scrollBy({ top: cambio, behavior: suave ? "smooth" : "auto" })
}

// Las flechas no cambian de turno si se está escribiendo o usando un menú o
// un desplegable (salvo si está bloqueado, como en el modo prueba).
function ignorarFlechas(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
      target.closest(
        '[role="combobox"]:not([aria-disabled]), [role="menu"], [role="listbox"]'
      ) !== null)
  )
}

// ---------------------------------------------------------------------------
// Piezas de la ventana
// ---------------------------------------------------------------------------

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
        <strong className="text-sm leading-tight text-acento @min-[760px]:text-base">
          {/* En una ventana estrecha no cabe "Turno activo": queda el punto y
              el borde del marco. */}
          {activo && (
            <span aria-hidden="true" className="@min-[760px]:hidden">
              ●{" "}
            </span>
          )}
          {MODELOS[modelo].name}
          {esModeradora && (
            <span className="@min-[760px]:hidden">
              {" "}
              <span aria-hidden="true">★</span>
              <span className="sr-only">Moderadora</span>
            </span>
          )}
        </strong>
        {esModeradora ? (
          <span className="hidden rounded-full bg-deepseek px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap text-sobre-acento @min-[760px]:inline-block">
            ★ Moderadora
          </span>
        ) : (
          <span className="hidden font-mono text-[11px] leading-tight text-texto-suave @min-[760px]:block">
            Debatiente · {rol}
          </span>
        )}
        <span
          className={cn(
            "hidden font-mono text-[11px] leading-tight font-semibold text-acento @min-[760px]:block",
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
        "flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-[11px] text-texto-suave",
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

// Margen para que el turno activo no quede debajo de las piezas fijas: en una
// ventana estrecha, los avatares arriba y la navegación abajo; en una ancha,
// la franja de la pregunta (34 px).
const MARGEN_DESPLAZAMIENTO =
  "scroll-mt-36 scroll-mb-28 @min-[760px]:scroll-mt-11 @min-[760px]:scroll-mb-4"

// Lo que necesita cada turno para pintar su texto.
type PropsTexto = { animar: boolean; alTerminar: () => void }

function Burbuja({
  turno,
  numero,
  activo,
  onSelect,
  texto,
  ref,
}: {
  turno: Turno
  numero: number
  activo: boolean
  onSelect: () => void
  texto: PropsTexto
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
        "flex max-w-[85%] shrink-0 flex-col gap-1.5 @min-[760px]:max-w-[70%]",
        lado === "izquierda" && "items-start self-start",
        lado === "derecha" && "items-end self-end",
        lado === "centro" && "items-center self-center @min-[760px]:max-w-[60%]"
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
        data-cursor="mano"
        className={cn(
          "burbuja px-4 py-3",
          lado === "izquierda" && "border-l-4 border-acento",
          lado === "derecha" && "border-r-4 border-acento",
          lado === "centro" && "border-t-4 border-acento"
        )}
      >
        <TextoTurno texto={turno.texto} {...texto} />
      </div>
    </article>
  )
}

function Puntos({ titulo, puntos }: { titulo: string; puntos: string[] }) {
  return (
    <div className="rounded-xl px-4 py-3 shadow-hundido">
      <h4 className="mb-1 font-semibold">{titulo}</h4>
      <ul className="list-disc space-y-1 pl-5">
        {puntos.map((punto, index) => (
          <li key={index}>{punto}</li>
        ))}
      </ul>
    </div>
  )
}

// La conclusión es una ventana de aviso, distinta de las burbujas: ancho
// completo, barra de título XP y más relieve. Se encuentra de un vistazo.
function Conclusion({
  turno,
  numero,
  activo,
  onSelect,
  onNuevo,
  texto,
  ref,
}: {
  turno: Moderation
  numero: number
  activo: boolean
  onSelect: () => void
  onNuevo?: () => void
  texto: PropsTexto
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
      <div className="flex flex-col gap-3 p-4 @min-[760px]:p-5">
        <div
          className="flex items-start gap-3"
          data-cursor="mano"
          onClick={onSelect}
        >
          <MiniCara modelo="deepseek" />
          <div className="flex min-w-0 flex-col gap-1">
            <MetaTurno turno={turno} activo={activo} />
            <TextoTurno
              texto={turno.texto}
              className="font-medium"
              {...texto}
            />
          </div>
        </div>
        <div className="grid gap-3 @min-[900px]:grid-cols-2">
          <Puntos titulo="Acuerdos" puntos={turno.agreements} />
          <Puntos titulo="Desacuerdos" puntos={turno.disagreements} />
        </div>
        <div className="rounded-xl border-l-4 border-deepseek bg-deepseek-bg px-4 py-3">
          <h4 className="font-semibold">Cuestión abierta</h4>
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

// Mientras se espera al servidor (o al Ollama del equipo para la conclusión).
function Esperando({ tarea }: { tarea: "debate" | "browser" }) {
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
        <p className="font-mono text-[11px] text-texto-suave">
          {debate
            ? "OpenAI y Mistral están preparando el debate…"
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

// ---------------------------------------------------------------------------
// Mesa de debate: el mismo componente para el debate real y el modo prueba
// ---------------------------------------------------------------------------

const SIN_TURNOS: Turno[] = []

// Va dentro de una <Ventana>: "debate" muestra el debate real y "prueba", el
// debate de ejemplo con las 28 expresiones. Solo cambia de dónde salen los
// turnos: la navegación y la reproducción son las mismas.
function Chat({ ventana }: { ventana: "debate" | "prueba" }) {
  const prueba = ventana === "prueba"
  const uid = React.useId()
  const reducido = useMovimientoReducido()
  const { activa, pedirNuevoDebate } = useEscritorio()
  const debate = useDebate()

  const inputRef = React.useRef<HTMLInputElement>(null)
  const avataresRef = React.useRef<Partial<Record<Modelo, BoopFace>>>({})
  // Expresión que llegó antes de que su avatar estuviera listo.
  const pendientesRef = React.useRef<Partial<Record<Modelo, Expresion>>>({})
  // Avatares que esperan una respuesta.
  const esperandoRef = React.useRef(new Set<Modelo>())
  const burbujasRef = React.useRef<(HTMLElement | null)[]>([])
  const escribiendoRef = React.useRef<HTMLDivElement>(null)

  const registrar = React.useCallback<Registrar>((modelo, avatar) => {
    if (!avatar) {
      delete avataresRef.current[modelo]
      return
    }
    avataresRef.current[modelo] = avatar
    if (esperandoRef.current.has(modelo)) {
      void avatar.startWaiting({ variant: "spin" }).catch(() => {})
    }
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

  // De dónde salen los turnos: el debate real vive fuera de la ventana (y su
  // reproducción también); el de prueba, aquí. El de prueba se ve entero de
  // golpe, sin "escribiendo…" ni texto animado (para revisar las 28
  // expresiones a su ritmo); la navegación y la reproducción son las mismas.
  const reproduccionPrueba = useReproduccionDebate({
    turnos: prueba ? DEBATE_EJEMPLO : SIN_TURNOS,
    claveDebate: 0,
    reproducir,
    reducido,
    todoVisible: prueba,
  })
  const deb = prueba ? reproduccionPrueba : debate.reproduccion
  const question = prueba ? PREGUNTA_EJEMPLO : debate.result?.question
  const turnos: Turno[] = prueba ? DEBATE_EJEMPLO : debate.turnos
  const pending = prueba ? null : debate.pending
  const activo: Turno | undefined = turnos[deb.activo]

  // La ventana del debate presta sus avatares a la reproducción del debate
  // real. Al abrirla, su avatar hace la expresión del turno activo.
  const { registrarReproductor } = debate
  const alAbrir = React.useEffectEvent(() => {
    if (activo) reproducir(activo)
  })
  React.useEffect(() => {
    if (prueba) return
    registrarReproductor(reproducir)
    alAbrir()
    return () => registrarReproductor(null)
  }, [prueba, registrarReproductor, reproducir])

  // El turno activo se lleva a la vista desde su principio: así el texto que
  // va creciendo se lee desde arriba.
  const alCambiarActivo = React.useEffectEvent(() => {
    desplazarDentro(burbujasRef.current[deb.activo], "inicio", !reducido)
  })
  React.useEffect(() => {
    if (deb.activo >= 0) alCambiarActivo()
  }, [deb.activo])

  // "Fulano está escribiendo…" también se ve, debajo del último turno.
  React.useEffect(() => {
    if (!deb.escribiendo) return
    desplazarDentro(escribiendoRef.current, "cerca", !reducido)
  }, [deb.escribiendo, reducido])

  // Mientras se espera una respuesta, los avatares que trabajan esperan. No es
  // la expresión de ningún turno: esa siempre la elige el modelo.
  React.useEffect(() => {
    if (!pending) return
    const modelos: Modelo[] =
      pending === "debate" ? ["openai", "mistral"] : ["deepseek"]
    // Siempre son los mismos objetos: se van rellenando al cargar cada avatar.
    const esperando = esperandoRef.current
    const avatares = avataresRef.current
    for (const modelo of modelos) {
      esperando.add(modelo)
      void avatares[modelo]?.startWaiting({ variant: "spin" }).catch(() => {})
    }
    return () => {
      for (const modelo of modelos) {
        esperando.delete(modelo)
        avatares[modelo]?.stopWaiting()
      }
    }
  }, [pending])

  // "Nuevo debate" (desde la conclusión, la Papelera o el menú Inicio).
  const reinicioInicial = React.useRef(debate.reinicio)
  React.useEffect(() => {
    if (prueba || debate.reinicio === reinicioInicial.current) return
    for (const avatar of Object.values(avataresRef.current)) avatar?.reset()
    inputRef.current?.focus()
  }, [prueba, debate.reinicio])

  // Flechas ← → para recorrer los turnos, solo si esta ventana es la activa y
  // no se está escribiendo.
  const alPulsarTecla = React.useEffectEvent((event: KeyboardEvent) => {
    if (activa !== ventana) return
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return
    if (ignorarFlechas(event.target) || document.querySelector("dialog[open]"))
      return
    if (event.key === "ArrowRight") {
      event.preventDefault()
      deb.siguiente()
    } else if (event.key === "ArrowLeft") {
      event.preventDefault()
      deb.anterior()
    }
  })

  React.useEffect(() => {
    const escuchar = (event: KeyboardEvent) => alPulsarTecla(event)
    window.addEventListener("keydown", escuchar)
    return () => window.removeEventListener("keydown", escuchar)
  }, [])

  // Debate abierto desde el Historial (solo en la ventana del debate real).
  const lectura = prueba ? null : debate.lectura

  let vs = `VS · Ronda 1/${ROUNDS}`
  if (prueba) vs = "MODO PRUEBA"
  else if (lectura) vs = `HISTORIAL · ${formatearFecha(lectura.fecha)}`
  else if (activo && isModeration(activo)) vs = "Conclusión"
  else if (activo && "ronda" in activo)
    vs = `VS · Ronda ${activo.ronda}/${ROUNDS}`
  else if (pending === "debate") vs = "VS · debatiendo…"

  function rolDe(modelo: Modelo) {
    if (modelo === "deepseek") return "Moderadora"
    return prueba ? "Prueba" : PROFILES[debate.profiles[modelo]].label
  }

  // Personalidad fija mientras hay un debate en pantalla.
  const bloqueado = debate.pending !== null || debate.result !== null
  const avisoId = `${uid}-aviso`

  return (
    <div className="flex min-h-full w-full flex-col @min-[760px]:h-full">
      {/* Personalidades y rótulo de la ronda */}
      <div className="grid gap-2 border-b border-linea p-3 @min-[760px]:grid-cols-[1fr_auto_1fr] @min-[760px]:items-end @min-[760px]:gap-5 @min-[760px]:px-4">
        {(["openai", "mistral"] as const).map((speaker, i) => (
          <React.Fragment key={speaker}>
            {i === 1 && (
              <p className="postit justify-self-center @min-[760px]:mb-2.5">
                {vs}
              </p>
            )}
            <SelectorPersonalidad
              speaker={speaker}
              value={debate.profiles[speaker]}
              bloqueado={bloqueado}
              prueba={prueba}
              onChange={(value) => debate.setProfile(speaker, value)}
            />
          </React.Fragment>
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3 @min-[760px]:grid @min-[760px]:min-h-0 @min-[760px]:grid-cols-[minmax(0,1fr)_210px] @min-[760px]:gap-4 @min-[760px]:p-4 @min-[1000px]:grid-cols-[minmax(0,1fr)_260px]">
        {/* Marcos de avatar: columna a la derecha en una ventana ancha y fila
            fija arriba en una estrecha. */}
        <aside
          aria-label="Participantes"
          className="sticky top-0 z-20 -mx-3 -mt-3 bg-crema px-3 py-2.5 shadow-[0_8px_8px_-8px_var(--sombra-oscura)] @min-[760px]:static @min-[760px]:order-last @min-[760px]:m-0 @min-[760px]:overflow-y-auto @min-[760px]:p-2.5 @min-[760px]:shadow-none"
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
          aria-live="polite"
          aria-label={prueba ? "Debate de ejemplo" : "Debate"}
          // Solo mientras no hay nada: después, los turnos se anuncian según
          // van apareciendo (también mientras se espera la conclusión).
          aria-busy={pending === "debate"}
          className="trama flex min-h-[50dvh] flex-col gap-5 rounded-xl p-3 shadow-hundido @min-[760px]:min-h-0 @min-[760px]:overflow-y-auto @min-[760px]:p-4"
        >
          {!question && (
            <p className="m-auto max-w-xs text-center text-texto-suave">
              Elige las personalidades y escribe una pregunta para empezar.
            </p>
          )}

          {question && <FranjaPregunta key={question} pregunta={question} />}

          {turnos.slice(0, deb.visibles).map((turno, i) => {
            const props = {
              numero: i + 1,
              activo: i === deb.activo,
              // Clic en el texto que se escribe: lo termina. En otro turno:
              // pasa a ser el activo.
              onSelect: () => deb.ir(i),
              texto: {
                animar: deb.debeAnimar(i),
                alTerminar: deb.alTerminarAnimacion,
              },
              ref: (el: HTMLElement | null) => {
                burbujasRef.current[i] = el
              },
            }
            return isModeration(turno) ? (
              <Conclusion
                key={`${i}-conclusion`}
                turno={turno}
                onNuevo={prueba ? undefined : debate.nuevoDebate}
                {...props}
              />
            ) : (
              <Burbuja key={`${i}-${turno.modelo}`} turno={turno} {...props} />
            )
          })}

          {deb.escribiendo && (
            <Escribiendo ref={escribiendoRef} modelo={deb.escribiendo} />
          )}

          {/* La conclusión desde el navegador se espera cuando ya se han
              mostrado los demás turnos. */}
          {pending && deb.visibles >= turnos.length && !deb.escribiendo && (
            <Esperando tarea={pending} />
          )}
        </div>
      </div>

      {/* El turno activo, también para lectores de pantalla. */}
      <p aria-live="polite" className="sr-only">
        {activo
          ? `Turno ${deb.activo + 1} de ${turnos.length}: ${describir(activo)}`
          : ""}
      </p>

      {/* Modo lectura: aviso y salida a un debate nuevo */}
      {lectura && (
        <div className="flex flex-wrap items-center gap-3 border-t border-linea bg-deepseek-bg px-3 py-2 @min-[760px]:px-4">
          <p className="min-w-48 flex-1 text-sm">
            Estás viendo un debate guardado. Escribe una pregunta para empezar
            otro.
          </p>
          <button
            type="button"
            onClick={debate.nuevoDebate}
            className="boton text-sm"
          >
            Nuevo debate
          </button>
        </div>
      )}

      {/* Navegación por turnos: solo cuando hay turnos */}
      {turnos.length > 0 && (
        <nav
          aria-label="Turnos del debate"
          className="sticky bottom-0 z-20 flex items-center gap-3 border-t border-linea bg-crema px-3 py-2 @min-[760px]:static @min-[760px]:px-4"
        >
          <div className="grid w-full grid-cols-[1fr_auto_1fr_auto_auto] items-center gap-2 text-sm @min-[760px]:flex @min-[760px]:text-base">
            {/* En una ventana muy estrecha, solo las flechas (como ↻): así
                cabe también "+ Nuevo debate" sin otra fila. */}
            <button
              type="button"
              className="boton"
              aria-keyshortcuts="ArrowLeft"
              disabled={!deb.hayAnterior}
              onClick={deb.anterior}
            >
              <span aria-hidden="true">◀</span>
              <span className="@max-[480px]:sr-only">Anterior</span>
            </button>
            <p className="text-center font-mono text-[11px] whitespace-nowrap @min-[760px]:w-32">
              <span className="@max-[480px]:hidden">Turno </span>
              {Math.max(deb.activo, 0) + 1} de {turnos.length}
            </p>
            <button
              type="button"
              className="boton"
              aria-keyshortcuts="ArrowRight"
              disabled={!deb.haySiguiente}
              onClick={deb.siguiente}
            >
              <span className="@max-[480px]:sr-only">Siguiente</span>
              <span aria-hidden="true">▶</span>
            </button>
            <button
              type="button"
              className="boton"
              disabled={!activo}
              onClick={deb.repetir}
            >
              <span aria-hidden="true">↻</span>
              <span className="@max-[480px]:sr-only">Repetir expresión</span>
            </button>
            <div className="flex items-center justify-end gap-4 @min-[760px]:ml-auto">
              <span className="hidden font-mono text-[11px] text-texto-suave @min-[1000px]:block">
                Usa ← → para moverte
              </span>
              {/* Discreto: el debate terminado ya está en el Historial. Si
                  aún se está generando, se pregunta antes de pararlo. En modo
                  lectura ya lo ofrece el aviso de arriba. */}
              {!prueba && !lectura && (
                <button
                  type="button"
                  className="boton-sutil"
                  title="Empezar un debate nuevo"
                  onClick={pending ? pedirNuevoDebate : debate.nuevoDebate}
                >
                  <span aria-hidden="true">+</span>
                  <span className="@max-[480px]:sr-only">Nuevo debate</span>
                </button>
              )}
            </div>
          </div>
        </nav>
      )}

      {!prueba && (debate.error || (debate.canUseBrowser && !pending)) && (
        <div className="flex flex-wrap items-center gap-3 border-t border-linea px-3 py-2 @min-[760px]:px-4">
          <p
            role="alert"
            className="min-w-60 flex-1 text-sm font-medium text-mistral"
          >
            {debate.error ?? "Falta la síntesis de DeepSeek."}
          </p>
          {debate.canUseBrowser && (
            <button
              type="button"
              onClick={debate.startBrowserModeration}
              className="boton text-sm"
            >
              Moderar con el Ollama de este equipo
            </button>
          )}
        </div>
      )}

      {/* Pregunta y botón Debatir */}
      {prueba ? (
        <p className="border-t border-linea px-3 py-3 text-sm @min-[760px]:px-4">
          Debate de ejemplo: un turno por cada una de las 28 expresiones,
          repartidos entre los tres avatares, un turno con una expresión que no
          existe y la conclusión. Usa la misma lógica que un debate real.
        </p>
      ) : (
        <form
          noValidate
          className="border-t border-linea px-3 py-3 @min-[760px]:px-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!debate.startDebate()) inputRef.current?.focus()
          }}
        >
          <div className="flex flex-col gap-2 @min-[480px]:flex-row @min-[480px]:gap-3">
            <input
              ref={inputRef}
              type="text"
              autoComplete="off"
              value={debate.input}
              onChange={(event) => debate.setInput(event.target.value)}
              maxLength={MAX_QUESTION_LENGTH}
              placeholder="Escribe una pregunta para el debate…"
              aria-label="Pregunta para el debate"
              aria-invalid={debate.vacia || undefined}
              aria-describedby={debate.vacia ? avisoId : undefined}
              className="campo flex-1"
            />
            {/* Las key evitan que un doble clic en "Debatir" pulse "Detener". */}
            {pending ? (
              <button
                key="stop"
                type="button"
                onClick={debate.stop}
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
          {debate.vacia && (
            <p
              id={avisoId}
              role="alert"
              className="mt-2 text-sm font-medium text-mistral"
            >
              Escribe una pregunta primero.
            </p>
          )}
        </form>
      )}

      <BarraEstado />
    </div>
  )
}

export { Chat }
