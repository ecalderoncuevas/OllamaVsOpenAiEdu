"use client"

/**
 * Contenido de la ventana "Historial" (va dentro de <Ventana id="historial">).
 * Estilo Explorador de Windows XP: panel de tareas a la izquierda, buscador, tabla en vista Detalles y barra de estado.
 */

import { useMemo, useState } from "react"

import { useHistorial } from "@/hooks/useHistorial"
import {
  eliminarDebate,
  pedirAbrirDebate,
  vaciarHistorial,
} from "@/lib/historial"

import ConfirmacionXP from "./ConfirmacionXP"
import ListaDebates from "./ListaDebates"
import estilos from "./historial.module.css"

interface Props {
  /** Trae al frente (o abre) la ventana de la Mesa de debate */
  mostrarVentanaDebate: () => void
}

// Sin tildes ni mayúsculas: "inmigracion" encuentra "Inmigración".
const normalizar = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

export default function VentanaHistorial({ mostrarVentanaDebate }: Props) {
  const { historial } = useHistorial()
  const [busqueda, setBusqueda] = useState("")
  const [seleccionado, setSeleccionado] = useState<string | null>(null)
  const [confirmarVaciar, setConfirmarVaciar] = useState(false)

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim())
    if (!q) return historial
    return historial.filter((d) =>
      normalizar(
        `${d.pregunta} ${d.personalidadOpenAI} ${d.personalidadMistral}`
      ).includes(q)
    )
  }, [historial, busqueda])

  const haySeleccion =
    !!seleccionado && filtrados.some((d) => d.id === seleccionado)

  function abrir(id: string) {
    mostrarVentanaDebate() // abre o trae al frente la Mesa de debate
    pedirAbrirDebate(id) // y le pide que muestre este debate
  }

  function eliminar(id: string) {
    const i = filtrados.findIndex((d) => d.id === id)
    eliminarDebate(id)
    const siguiente = filtrados[i + 1] ?? filtrados[i - 1]
    setSeleccionado(siguiente ? siguiente.id : null)
  }

  const n = historial.length

  return (
    <div className={estilos.explorador}>
      <aside className={estilos.panel} aria-label="Tareas del historial">
        <section className={estilos.panelCaja}>
          <h3 className={estilos.panelTitulo}>Tareas del historial</h3>
          <button
            type="button"
            className={estilos.panelAccion}
            disabled={!haySeleccion}
            onClick={() => seleccionado && abrir(seleccionado)}
          >
            Abrir debate
          </button>
          <button
            type="button"
            className={estilos.panelAccion}
            disabled={!haySeleccion}
            onClick={() => seleccionado && eliminar(seleccionado)}
          >
            Enviar a la Papelera
          </button>
          <button
            type="button"
            className={estilos.panelAccion}
            disabled={n === 0}
            onClick={() => setConfirmarVaciar(true)}
          >
            Vaciar historial
          </button>
        </section>
        <section className={estilos.panelCaja}>
          <h3 className={estilos.panelTitulo}>Detalles</h3>
          <p className={estilos.panelTexto}>
            Se guardan los últimos 30 debates en este navegador. Los eliminados
            van a la Papelera.
          </p>
        </section>
      </aside>

      <div className={estilos.principal}>
        <label className={estilos.buscador}>
          <span className={estilos.buscadorEtiqueta}>Buscar</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Pregunta o personalidad…"
          />
        </label>

        {n === 0 ? (
          <p className={estilos.vacio}>
            Todavía no hay debates. Cuando hagas uno, aparecerá aquí.
          </p>
        ) : filtrados.length === 0 ? (
          <p className={estilos.vacio}>
            Ningún debate coincide con «{busqueda}».
          </p>
        ) : (
          <ListaDebates
            debates={filtrados}
            tipo="historial"
            seleccionado={seleccionado}
            onSeleccionar={setSeleccionado}
            onAccionPrincipal={abrir}
            onSuprimir={eliminar}
            etiqueta="Debates guardados. Enter para abrir, Supr para enviar a la Papelera."
          />
        )}

        <p className={estilos.estado} role="status">
          {n} {n === 1 ? "debate" : "debates"}
          {busqueda.trim() &&
            ` · ${filtrados.length} ${filtrados.length === 1 ? "encontrado" : "encontrados"}`}
        </p>
      </div>

      {confirmarVaciar && (
        <ConfirmacionXP
          titulo="Vaciar historial"
          mensaje={`¿Enviar ${n === 1 ? "el debate" : `los ${n} debates`} a la Papelera? Podrás restaurarlos desde allí.`}
          alAceptar={() => {
            vaciarHistorial()
            setSeleccionado(null)
            setConfirmarVaciar(false)
          }}
          alCancelar={() => setConfirmarVaciar(false)}
        />
      )}
    </div>
  )
}
