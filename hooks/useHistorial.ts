"use client"

/**
 * Devuelve el historial y la Papelera y se actualiza solo cuando cambian
 * (en esta pestaña, por el evento 'historial-cambiado', y en otras pestañas, por el evento 'storage').
 *
 * Usa useSyncExternalStore con el texto guardado como "foto": solo se vuelve a
 * leer la lista cuando ese texto cambia. En el servidor, todo vacío.
 */

import { useMemo, useSyncExternalStore } from "react"

import {
  EVENTO_CAMBIO,
  leerCrudo,
  parsear,
  soloHistorial,
  soloPapelera,
} from "@/lib/historial"

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO_CAMBIO, avisar)
  window.addEventListener("storage", avisar)
  return () => {
    window.removeEventListener(EVENTO_CAMBIO, avisar)
    window.removeEventListener("storage", avisar)
  }
}

export function useHistorial() {
  const crudo = useSyncExternalStore(suscribir, leerCrudo, () => null)
  return useMemo(() => {
    const todo = parsear(crudo)
    return { historial: soloHistorial(todo), papelera: soloPapelera(todo) }
  }, [crudo])
}
