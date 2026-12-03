"use client"

import * as React from "react"

import {
  TEXTO_OLLAMA,
  useEscritorio,
  type EstadoOllama,
} from "@/components/contexto-escritorio"
import { PasosOllama, PuntoOllama } from "@/components/ollama-help"
import { OLLAMA_MODEL } from "@/lib/browser-moderator"
import { ROUNDS } from "@/lib/debate"
import { CATALOGO } from "@/lib/expresiones"
import { cn } from "@/lib/utils"

export const CLAVE_SIN_BIENVENIDA = "sin-bienvenida"

// ---------------------------------------------------------------------------
// Bienvenida: aviso pequeño, arriba a la derecha, al cargar
// ---------------------------------------------------------------------------

export function AppBienvenida() {
  const { abrir, cerrar } = useEscritorio()
  const [noMostrar, setNoMostrar] = React.useState(false)

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-base">
        Elige las personalidades y escribe una pregunta. OpenAI y Mistral
        debatirán {ROUNDS} rondas, y DeepSeek moderará y sacará la conclusión
        con el Ollama de tu equipo.
      </p>
      <p className="text-texto-suave">
        En cada turno, el propio modelo elige la expresión de su avatar. Son IA:
        pueden equivocarse y sus opiniones son parte del debate.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="boton" onClick={() => abrir("prueba")}>
          Probar las 28 expresiones
        </button>
        <button type="button" className="boton" onClick={() => abrir("manual")}>
          Cómo usar tu Ollama
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linea pt-3">
        <label className="flex min-h-11 items-center gap-2" data-cursor="mano">
          <input
            type="checkbox"
            className="size-4 accent-[var(--deepseek)]"
            checked={noMostrar}
            onChange={(event) => {
              const valor = event.target.checked
              setNoMostrar(valor)
              try {
                if (valor) localStorage.setItem(CLAVE_SIN_BIENVENIDA, "1")
                else localStorage.removeItem(CLAVE_SIN_BIENVENIDA)
              } catch {
                // Sin almacenamiento, simplemente vuelve a salir.
              }
            }}
          />
          No volver a mostrar
        </label>
        <button
          type="button"
          className="boton boton-principal"
          onClick={() => cerrar("bienvenida")}
        >
          Empezar
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Cómo usar tu Ollama
// ---------------------------------------------------------------------------

export function AppManual() {
  const { abrir } = useEscritorio()
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        DeepSeek modera con el Ollama de tu propio equipo. Sigue estos pasos una
        vez:
      </p>
      <PasosOllama />
      <button
        type="button"
        className="boton self-end"
        onClick={() => abrir("comprobar")}
      >
        Comprobar mi Ollama
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Comprobar Ollama
// ---------------------------------------------------------------------------

function Linea({ ok, texto }: { ok: boolean | null; texto: string }) {
  return (
    <li className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className={cn(
          "grid size-5 place-items-center rounded-full font-mono text-[11px] font-semibold",
          ok === true && "bg-openai text-sobre-acento",
          ok === false && "bg-mistral text-sobre-acento",
          ok === null && "shadow-hundido"
        )}
      >
        {ok === true ? "✓" : ok === false ? "✕" : ""}
      </span>
      {texto}
    </li>
  )
}

function lineas(estado: EstadoOllama) {
  const conexion =
    estado === "conectado" || estado === "sin-modelo"
      ? true
      : estado === "error"
        ? false
        : null
  const modelo =
    estado === "conectado" ? true : estado === "sin-modelo" ? false : null
  return {
    conexion: {
      ok: conexion,
      texto:
        conexion === true
          ? "Conectado con tu Ollama"
          : conexion === false
            ? "No conectado"
            : "Conexión sin comprobar",
    },
    modelo: {
      ok: modelo,
      texto:
        modelo === true
          ? `Modelo ${OLLAMA_MODEL} encontrado`
          : modelo === false
            ? `Falta el modelo ${OLLAMA_MODEL}`
            : `Modelo ${OLLAMA_MODEL} sin comprobar`,
    },
  }
}

export function AppComprobar() {
  const { ollama, abrir } = useEscritorio()
  const { estado, mensaje } = ollama
  const { conexion, modelo } = lineas(estado)
  const falla = estado === "error" || estado === "sin-modelo"

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="boton boton-principal"
          disabled={estado === "comprobando"}
          onClick={ollama.comprobar}
        >
          Comprobar ahora
        </button>
        <p
          role="status"
          className="flex items-center gap-1.5 font-mono text-[11px]"
        >
          <PuntoOllama estado={estado} />
          {TEXTO_OLLAMA[estado]}
        </p>
      </div>

      <ul className="flex flex-col gap-1.5 rounded-xl p-3 shadow-hundido">
        <Linea {...conexion} />
        <Linea {...modelo} />
      </ul>

      {mensaje && (
        <p className={cn(falla && "font-medium text-mistral")}>{mensaje}</p>
      )}

      {falla && (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Si no funciona</h3>
          <ul className="list-disc space-y-1 pl-5">
            {estado === "sin-modelo" ? (
              <li>
                Descarga el modelo con{" "}
                <code className="font-mono text-[11px]">
                  ollama pull {OLLAMA_MODEL}
                </code>
                .
              </li>
            ) : (
              <>
                <li>Comprueba que Ollama está abierto en este equipo.</li>
                <li>
                  Ciérralo del todo y ábrelo con OLLAMA_ORIGINS, como dice el
                  manual.
                </li>
                <li>
                  Usa Chrome o Edge y acepta el permiso de acceso a la red
                  local.
                </li>
              </>
            )}
          </ul>
          <button
            type="button"
            className="boton self-start"
            onClick={() => abrir("manual")}
          >
            Ver cómo usar tu Ollama
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Expresiones: leyenda de los 28 estados
// ---------------------------------------------------------------------------

export function AppExpresiones() {
  const { abrir } = useEscritorio()
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        En cada turno, el propio modelo elige una de estas expresiones y su
        avatar la reproduce. Si elige una que no existe, el avatar se queda en
        reposo y el texto se conserva.
      </p>
      <ol className="grid gap-x-6 gap-y-1 text-sm @min-[520px]:grid-cols-2">
        {CATALOGO.map(({ valor, etiqueta }, i) => (
          <li
            key={valor}
            className="flex items-baseline gap-2 border-b border-linea py-1"
          >
            <span className="w-6 font-mono text-[11px] text-texto-suave">
              {i + 1}
            </span>
            <span className="flex-1">{etiqueta}</span>
            <code className="font-mono text-[11px] text-texto-suave">
              {valor}
            </code>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="boton boton-principal self-end"
        onClick={() => abrir("prueba")}
      >
        Probar las 28 en el modo prueba
      </button>
    </div>
  )
}
