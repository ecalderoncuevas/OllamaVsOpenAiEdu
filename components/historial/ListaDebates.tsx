"use client"

/**
 * Tabla de debates en vista "Detalles", como el Explorador de Windows XP.
 * Clic = seleccionar · doble clic o Enter = abrir/acción principal · Supr = eliminar · ↑ ↓ = moverse.
 * La usan las ventanas Historial y Papelera.
 */

import { useEffect, useRef } from "react"

import { formatearFecha, type DebateGuardado } from "@/lib/historial"

import estilos from "./historial.module.css"

interface Props {
  debates: DebateGuardado[]
  tipo: "historial" | "papelera"
  seleccionado: string | null
  onSeleccionar: (id: string) => void
  /** Doble clic / Enter: abrir (historial) o restaurar (papelera) */
  onAccionPrincipal: (id: string) => void
  /** Tecla Supr */
  onSuprimir: (id: string) => void
  /** Etiqueta para lectores de pantalla */
  etiqueta: string
}

export default function ListaDebates({
  debates,
  tipo,
  seleccionado,
  onSeleccionar,
  onAccionPrincipal,
  onSuprimir,
  etiqueta,
}: Props) {
  const filas = useRef<(HTMLTableRowElement | null)[]>([])
  // Tras quitar una fila con el teclado, el foco pasa a la que queda
  // seleccionada (si no, se perdería al desaparecer la fila).
  const reenfocar = useRef(false)

  useEffect(() => {
    if (!reenfocar.current) return
    const i = debates.findIndex((d) => d.id === seleccionado)
    if (i < 0) return
    reenfocar.current = false
    filas.current[i]?.focus()
  }, [debates, seleccionado])

  function alTeclear(e: React.KeyboardEvent, i: number, id: string) {
    if (e.key === "Enter") {
      e.preventDefault()
      reenfocar.current = tipo === "papelera"
      onAccionPrincipal(id)
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault()
      reenfocar.current = true
      onSuprimir(id)
    } else if (
      e.key === "ArrowDown" ||
      e.key === "ArrowUp" ||
      e.key === "Home" ||
      e.key === "End"
    ) {
      e.preventDefault()
      const j =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? debates.length - 1
            : Math.min(
                debates.length - 1,
                Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))
              )
      onSeleccionar(debates[j].id)
      filas.current[j]?.focus()
    }
  }

  const haySeleccion = debates.some((d) => d.id === seleccionado)

  return (
    <div className={estilos.tablaCaja}>
      <table className={estilos.tabla} role="grid" aria-label={etiqueta}>
        <thead>
          <tr>
            {tipo === "historial" ? (
              <>
                <th className={estilos.colFecha}>Fecha</th>
                <th>Pregunta</th>
                <th
                  className={`${estilos.colPersonalidad} ${estilos.colOcultable}`}
                >
                  OpenAI
                </th>
                <th
                  className={`${estilos.colPersonalidad} ${estilos.colOcultable}`}
                >
                  Mistral
                </th>
                <th className={estilos.colNumero}>Turnos</th>
              </>
            ) : (
              <>
                <th>Pregunta</th>
                <th className={`${estilos.colFecha} ${estilos.colOcultable}`}>
                  Fecha del debate
                </th>
                <th className={estilos.colFecha}>Eliminado</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {debates.map((d, i) => {
            const activo = d.id === seleccionado
            return (
              <tr
                key={d.id}
                ref={(el) => {
                  filas.current[i] = el
                }}
                tabIndex={activo || (!haySeleccion && i === 0) ? 0 : -1}
                aria-selected={activo}
                className={activo ? estilos.filaSeleccionada : undefined}
                onClick={() => onSeleccionar(d.id)}
                onDoubleClick={() => onAccionPrincipal(d.id)}
                onFocus={() => onSeleccionar(d.id)}
                onKeyDown={(e) => alTeclear(e, i, d.id)}
              >
                {tipo === "historial" ? (
                  <>
                    <td className={estilos.celdaMono}>
                      {formatearFecha(d.fecha)}
                    </td>
                    <td className={estilos.celdaPregunta} title={d.pregunta}>
                      {d.pregunta}
                    </td>
                    <td
                      className={`${estilos.celdaOpenAI} ${estilos.colOcultable}`}
                      title={d.personalidadOpenAI}
                    >
                      {d.personalidadOpenAI}
                    </td>
                    <td
                      className={`${estilos.celdaMistral} ${estilos.colOcultable}`}
                      title={d.personalidadMistral}
                    >
                      {d.personalidadMistral}
                    </td>
                    <td className={`${estilos.celdaMono} ${estilos.colNumero}`}>
                      {d.turnos.length}
                    </td>
                  </>
                ) : (
                  <>
                    <td className={estilos.celdaPregunta} title={d.pregunta}>
                      {d.pregunta}
                    </td>
                    <td
                      className={`${estilos.celdaMono} ${estilos.colOcultable}`}
                    >
                      {formatearFecha(d.fecha)}
                    </td>
                    <td className={estilos.celdaMono}>
                      {d.eliminado ? formatearFecha(d.eliminado) : ""}
                    </td>
                  </>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
