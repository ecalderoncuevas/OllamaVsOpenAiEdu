"use client"

/**
 * Contenido de la ventana "Papelera" (va dentro de <Ventana id="papelera">).
 * Muestra los debates eliminados del historial: Restaurar, Eliminar definitivamente y Vaciar Papelera.
 */

import { useState } from "react"

import { useHistorial } from "@/hooks/useHistorial"
import {
  eliminarDefinitivamente,
  restaurarDebate,
  vaciarPapelera,
} from "@/lib/historial"

import ConfirmacionXP from "./ConfirmacionXP"
import ListaDebates from "./ListaDebates"
import estilos from "./historial.module.css"

type Confirmacion = { tipo: "uno"; id: string } | { tipo: "todo" } | null

export default function VentanaPapelera() {
  const { papelera } = useHistorial()
  const [seleccionado, setSeleccionado] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<Confirmacion>(null)

  const haySeleccion =
    !!seleccionado && papelera.some((d) => d.id === seleccionado)

  function seleccionarVecino(id: string) {
    const i = papelera.findIndex((d) => d.id === id)
    const vecino = papelera[i + 1] ?? papelera[i - 1]
    setSeleccionado(vecino ? vecino.id : null)
  }

  function restaurar(id: string) {
    seleccionarVecino(id)
    restaurarDebate(id)
  }

  const n = papelera.length

  return (
    <div className={estilos.explorador}>
      <aside className={estilos.panel} aria-label="Tareas de la Papelera">
        <section className={estilos.panelCaja}>
          <h3 className={estilos.panelTitulo}>Tareas de la Papelera</h3>
          <button
            type="button"
            className={estilos.panelAccion}
            disabled={!haySeleccion}
            onClick={() => seleccionado && restaurar(seleccionado)}
          >
            Restaurar este debate
          </button>
          <button
            type="button"
            className={estilos.panelAccion}
            disabled={!haySeleccion}
            onClick={() =>
              seleccionado && setConfirmar({ tipo: "uno", id: seleccionado })
            }
          >
            Eliminar definitivamente
          </button>
          <button
            type="button"
            className={estilos.panelAccion}
            disabled={n === 0}
            onClick={() => setConfirmar({ tipo: "todo" })}
          >
            Vaciar la Papelera
          </button>
        </section>
      </aside>

      <div className={estilos.principal}>
        {n === 0 ? (
          <p className={estilos.vacio}>La Papelera está vacía.</p>
        ) : (
          <ListaDebates
            debates={papelera}
            tipo="papelera"
            seleccionado={seleccionado}
            onSeleccionar={setSeleccionado}
            onAccionPrincipal={restaurar}
            onSuprimir={(id) => setConfirmar({ tipo: "uno", id })}
            etiqueta="Debates eliminados. Enter para restaurar, Supr para eliminar definitivamente."
          />
        )}

        <p className={estilos.estado} role="status">
          {n} {n === 1 ? "debate" : "debates"} en la Papelera
        </p>
      </div>

      {confirmar && (
        <ConfirmacionXP
          titulo={
            confirmar.tipo === "todo"
              ? "Vaciar la Papelera"
              : "Eliminar definitivamente"
          }
          mensaje={
            confirmar.tipo === "todo"
              ? `¿Eliminar para siempre ${n === 1 ? "el debate" : `los ${n} debates`} de la Papelera? No se puede deshacer.`
              : "¿Eliminar para siempre este debate? No se puede deshacer."
          }
          alAceptar={() => {
            if (confirmar.tipo === "todo") {
              vaciarPapelera()
              setSeleccionado(null)
            } else {
              seleccionarVecino(confirmar.id)
              eliminarDefinitivamente(confirmar.id)
            }
            setConfirmar(null)
          }}
          alCancelar={() => setConfirmar(null)}
        />
      )}
    </div>
  )
}
