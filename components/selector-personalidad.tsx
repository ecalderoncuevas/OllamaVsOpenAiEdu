"use client"

import * as React from "react"

import { MODELOS, type SpeakerId } from "@/lib/debate"
import { PROFILE_IDS, PROFILES, type ProfileId } from "@/lib/profiles"
import { cn } from "@/lib/utils"

// Desplegable de personalidad: "combo box" de XP con cuerpo neumórfico y el
// color del modelo. Sigue el patrón "select-only combobox" de la guía ARIA:
// el foco se queda en el botón y aria-activedescendant señala la opción
// resaltada.
//
// Teclado: Intro / Espacio / ↓ / ↑ abren · ↑ ↓ mueven · Inicio / Fin ·
// una letra salta a la opción que empieza por ella · Intro elige · Esc cierra
// sin cambiar.
export function SelectorPersonalidad({
  speaker,
  value,
  bloqueado,
  prueba,
  onChange,
}: {
  speaker: SpeakerId
  value: ProfileId
  bloqueado: boolean
  prueba: boolean
  onChange: (value: ProfileId) => void
}) {
  const { name } = MODELOS[speaker]
  const uid = React.useId()
  const ids = {
    etiqueta: `${uid}-etiqueta`,
    lista: `${uid}-lista`,
    bloqueo: `${uid}-bloqueo`,
    opcion: (id: ProfileId) => `${uid}-${id}`,
  }

  const [abierto, setAbierto] = React.useState(false)
  const [resaltada, setResaltada] = React.useState<ProfileId>(value)
  const [arriba, setArriba] = React.useState(false)
  const botonRef = React.useRef<HTMLButtonElement>(null)
  const listaRef = React.useRef<HTMLUListElement>(null)

  const desactivado = bloqueado || prueba
  const textoBloqueo = prueba
    ? "En el modo prueba no se elige personalidad"
    : "Personalidad fija durante el debate. Pulsa «Nuevo debate» para cambiarla."

  // Lleva la opción resaltada a la vista dentro de la lista (sin mover la
  // ventana que hay detrás).
  const idResaltada = ids.opcion(resaltada)
  React.useEffect(() => {
    const lista = listaRef.current
    const opcion = document.getElementById(idResaltada)
    if (!abierto || !lista || !opcion) return
    if (opcion.offsetTop < lista.scrollTop) lista.scrollTop = opcion.offsetTop
    else if (
      opcion.offsetTop + opcion.offsetHeight >
      lista.scrollTop + lista.clientHeight
    ) {
      lista.scrollTop =
        opcion.offsetTop + opcion.offsetHeight - lista.clientHeight
    }
  }, [abierto, idResaltada])

  function abrir(inicial: ProfileId = value) {
    if (desactivado) return
    // Hacia arriba si no cabe debajo.
    const caja = botonRef.current?.getBoundingClientRect()
    if (caja) {
      const debajo = window.innerHeight - caja.bottom - 48
      setArriba(debajo < 320 && caja.top > debajo)
    }
    setResaltada(inicial)
    setAbierto(true)
  }

  function cerrar() {
    setAbierto(false)
  }

  function elegir(id: ProfileId) {
    onChange(id)
    cerrar()
    botonRef.current?.focus()
  }

  function mover(delta: number) {
    const i = PROFILE_IDS.indexOf(resaltada)
    const j = Math.min(Math.max(i + delta, 0), PROFILE_IDS.length - 1)
    setResaltada(PROFILE_IDS[j])
  }

  // Salta a la siguiente opción que empieza por esa letra.
  function buscarLetra(letra: string, desde: ProfileId) {
    const inicio = PROFILE_IDS.indexOf(desde)
    for (let paso = 1; paso <= PROFILE_IDS.length; paso++) {
      const id = PROFILE_IDS[(inicio + paso) % PROFILE_IDS.length]
      if (PROFILES[id].label.toLowerCase().startsWith(letra)) return id
    }
    return null
  }

  function alPulsarTecla(event: React.KeyboardEvent) {
    if (desactivado) return
    const { key } = event
    const letra = key.length === 1 && /\S/.test(key) ? key.toLowerCase() : null

    if (!abierto) {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(key)) {
        event.preventDefault()
        abrir()
      } else if (key === "Home" || key === "End") {
        event.preventDefault()
        abrir(key === "Home" ? PROFILE_IDS[0] : PROFILE_IDS.at(-1))
      } else if (letra) {
        const id = buscarLetra(letra, value)
        if (id) abrir(id)
      }
      return
    }

    switch (key) {
      case "ArrowDown":
        event.preventDefault()
        mover(1)
        break
      case "ArrowUp":
        event.preventDefault()
        mover(-1)
        break
      case "Home":
        event.preventDefault()
        setResaltada(PROFILE_IDS[0])
        break
      case "End":
        event.preventDefault()
        setResaltada(PROFILE_IDS.at(-1)!)
        break
      case "Enter":
      case " ":
        event.preventDefault()
        elegir(resaltada)
        break
      case "Escape":
        event.preventDefault()
        event.stopPropagation()
        cerrar()
        break
      case "Tab":
        cerrar()
        break
      default:
        if (letra) {
          const id = buscarLetra(letra, resaltada)
          if (id) setResaltada(id)
        }
    }
  }

  return (
    <div
      className={cn(`modelo-${speaker}`, "combo", abierto && "combo--abierto")}
    >
      <span id={ids.etiqueta} className="combo__etiqueta">
        {name}
      </span>
      <button
        ref={botonRef}
        type="button"
        role="combobox"
        aria-labelledby={`${ids.etiqueta} ${uid}-valor`}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={ids.lista}
        aria-activedescendant={abierto ? ids.opcion(resaltada) : undefined}
        aria-disabled={desactivado || undefined}
        aria-describedby={desactivado ? ids.bloqueo : undefined}
        title={desactivado ? textoBloqueo : `Personalidad de ${name}`}
        className="combo__campo"
        onClick={() => (abierto ? cerrar() : abrir())}
        onKeyDown={alPulsarTecla}
        onBlur={(event) => {
          if (!listaRef.current?.contains(event.relatedTarget)) cerrar()
        }}
      >
        <span aria-hidden="true" className="combo__color" />
        <span id={`${uid}-valor`} className="min-w-0 flex-1 truncate">
          {prueba ? "Prueba" : PROFILES[value].label}
        </span>
        <span aria-hidden="true" className="combo__flecha">
          {abierto ? "▲" : "▼"}
        </span>
      </button>
      {desactivado && (
        <span id={ids.bloqueo} className="sr-only">
          {textoBloqueo}
        </span>
      )}

      <ul
        ref={listaRef}
        id={ids.lista}
        role="listbox"
        aria-labelledby={ids.etiqueta}
        tabIndex={-1}
        hidden={!abierto}
        className={cn("combo__lista", arriba && "combo__lista--arriba")}
      >
        {PROFILE_IDS.map((id) => (
          <li
            key={id}
            id={ids.opcion(id)}
            role="option"
            aria-selected={id === value}
            data-resaltada={id === resaltada || undefined}
            className="combo__opcion"
            // Que el botón no pierda el foco al pulsar una opción.
            onPointerDown={(event) => event.preventDefault()}
            onPointerEnter={() => setResaltada(id)}
            onClick={() => elegir(id)}
          >
            <span aria-hidden="true" className="combo__check">
              {id === value ? "✓" : ""}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold">
                {PROFILES[id].label}
              </span>
              <span className="text-xs text-texto-suave">
                {PROFILES[id].descripcion}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
