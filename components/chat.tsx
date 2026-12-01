"use client"

import * as React from "react"

import { ChatButton } from "@/components/chat-button"
import { ChatCard } from "@/components/chat-card"
import { ChatInput } from "@/components/chat-input"
import { OllamaHelp } from "@/components/ollama-help"
import { moderateInBrowser } from "@/lib/browser-moderator"
import {
  DEFAULT_PROFILES,
  MAX_QUESTION_LENGTH,
  ROUNDS,
  SPEAKER_ORDER,
  SPEAKERS,
  type DebateFailure,
  type DebateSuccess,
  type Moderation,
  type Profiles,
  type SpeakerId,
  type Turn,
} from "@/lib/debate"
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

function ProfileSelect({
  speaker,
  value,
  disabled,
  onChange,
}: {
  speaker: SpeakerId
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (
    <label className="min-w-0 flex-1 rounded-2xl px-4 py-3 shadow-neu-sm">
      <span className="font-semibold">{SPEAKERS[speaker].name}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 block w-full rounded-lg bg-neu py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-neu-foreground/60 disabled:opacity-60"
      >
        {PROFILE_IDS.map((id) => (
          <option key={id} value={id}>
            {PROFILES[id].label}
          </option>
        ))}
      </select>
    </label>
  )
}

function ModerationPoints({
  title,
  points,
}: {
  title: string
  points: string[]
}) {
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul className="list-disc pl-5">
        {points.map((point, index) => (
          <li key={index}>{point}</li>
        ))}
      </ul>
    </div>
  )
}

function Chat() {
  const [profiles, setProfiles] = React.useState<Profiles>(DEFAULT_PROFILES)
  const [input, setInput] = React.useState("")
  const [result, setResult] = React.useState<Result | null>(null)
  const [pending, setPending] = React.useState<Task | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  // El debate ha terminado, pero el servidor no ha podido usar Ollama.
  const [canUseBrowser, setCanUseBrowser] = React.useState(false)

  const abortRef = React.useRef<AbortController | null>(null)

  React.useEffect(() => () => abortRef.current?.abort(), [])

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

  // El navegador pide la síntesis directamente al Ollama de este equipo.
  async function moderateHere(
    question: string,
    turns: Turn[],
    signal: AbortSignal
  ) {
    const moderation = await moderateInBrowser(question, turns, signal)
    if (signal.aborted) return

    setResult({ question, turns, moderation })
    setCanUseBrowser(false)
    setInput("")
  }

  function startDebate() {
    const question = input.trim()
    if (!question || pending) return

    setResult({ question, turns: [], moderation: null })
    setCanUseBrowser(false)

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

      const { turns, moderation } = data
      setResult({ question, turns, moderation })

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

  return (
    <ChatCard>
      <header className="mb-4 flex gap-4">
        {SPEAKER_ORDER.map((speaker) => (
          <ProfileSelect
            key={speaker}
            speaker={speaker}
            value={profiles[speaker]}
            disabled={pending !== null}
            onChange={(value) => {
              if (!isProfileId(value)) return
              setProfiles((current) => ({ ...current, [speaker]: value }))
            }}
          />
        ))}
      </header>

      <div
        role="log"
        aria-label="Debate"
        aria-busy={pending !== null}
        className="-mx-2 mb-4 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4"
      >
        {!result && (
          <p className="m-auto max-w-md text-center">
            Elige los perfiles y haz una pregunta. OpenAI y Mistral debatirán{" "}
            {ROUNDS} rondas. DeepSeek hará la síntesis con el Ollama de tu
            equipo: compruébalo antes de empezar. Son IA: pueden equivocarse y
            sus opiniones son parte del debate.
          </p>
        )}

        {result && (
          <h2 className="max-w-[85%] self-center rounded-2xl px-5 py-4 text-center font-semibold wrap-break-word shadow-neu-sm">
            {result.question}
          </h2>
        )}

        {result?.turns.map(({ speaker, name, profile, round, text }) => (
          <article
            key={`${speaker}-${round}`}
            className={cn(
              "max-w-[85%] rounded-2xl px-5 py-4 wrap-break-word whitespace-pre-wrap shadow-neu-inset lg:max-w-[70%]",
              speaker === "openai" ? "self-start" : "self-end"
            )}
          >
            <h3 className="mb-1 text-sm font-semibold">
              {name} · {PROFILES[profile].label} · Ronda {round}
            </h3>
            {text}
          </article>
        ))}

        {result?.moderation && (
          <section
            aria-label="Síntesis de la moderadora"
            className="flex flex-col gap-3 rounded-2xl px-5 py-4 wrap-break-word shadow-neu-sm"
          >
            <h3 className="text-lg font-semibold">
              Síntesis de DeepSeek, la moderadora
            </h3>
            <ModerationPoints
              title="Acuerdos"
              points={result.moderation.agreements}
            />
            <ModerationPoints
              title="Desacuerdos"
              points={result.moderation.disagreements}
            />
            <div>
              <h4 className="font-semibold">Cuestión abierta</h4>
              <p>{result.moderation.openQuestion}</p>
            </div>
          </section>
        )}

        {pending && (
          <p className="animate-pulse self-center px-4 text-center text-sm">
            {pending === "debate"
              ? "OpenAI y Mistral debaten y después DeepSeek hace la síntesis. Puede tardar uno o dos minutos..."
              : "DeepSeek prepara la síntesis en este equipo. Si el navegador pide permiso, acéptalo..."}
          </p>
        )}
      </div>

      {(error || (canUseBrowser && !pending)) && (
        <div className="mb-3 flex flex-wrap items-center gap-3 px-2">
          <p role="alert" className="min-w-60 flex-1 text-sm font-medium">
            {error ?? "Falta la síntesis de DeepSeek."}
          </p>
          {canUseBrowser && (
            <ChatButton
              onClick={startBrowserModeration}
              className="min-h-11 py-2 text-sm"
            >
              Moderar con el Ollama de este equipo
            </ChatButton>
          )}
        </div>
      )}

      <OllamaHelp />

      <form
        className="flex gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          startDebate()
        }}
      >
        <ChatInput
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={MAX_QUESTION_LENGTH}
          placeholder="Escribe una pregunta para el debate..."
          aria-label="Pregunta para el debate"
          className="min-w-0 flex-1"
        />
        {/* Las key evitan que un doble clic en "Debatir" pulse "Detener". */}
        {pending ? (
          <ChatButton key="stop" onClick={stop} className="h-14">
            Detener
          </ChatButton>
        ) : (
          <ChatButton
            key="start"
            type="submit"
            disabled={!input.trim()}
            className="h-14"
          >
            Debatir
          </ChatButton>
        )}
      </form>
    </ChatCard>
  )
}

export { Chat }
