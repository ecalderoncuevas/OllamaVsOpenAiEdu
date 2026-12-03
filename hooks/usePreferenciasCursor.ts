"use client"

import { useEffect, useState } from "react"

// Opciones del menú Inicio, como en el Panel de control de Windows. Las dos
// están activadas por defecto y se guardan en localStorage.
// "Cursor clásico" desactivado devuelve el cursor del sistema: hay personas
// que necesitan el cursor grande de accesibilidad.

function leer(clave: string) {
  if (typeof window === "undefined") return true
  try {
    return localStorage.getItem(clave) !== "no"
  } catch {
    return true
  }
}

export function usePreferenciasCursor() {
  const [cursorClasico, setCursorClasico] = useState(() =>
    leer("cursorClasico")
  )
  const [rastroPuntero, setRastroPuntero] = useState(() =>
    leer("rastroPuntero")
  )

  useEffect(() => {
    document.documentElement.classList.toggle("cursor-sistema", !cursorClasico)
    try {
      localStorage.setItem("cursorClasico", cursorClasico ? "si" : "no")
      localStorage.setItem("rastroPuntero", rastroPuntero ? "si" : "no")
    } catch {}
  }, [cursorClasico, rastroPuntero])

  return { cursorClasico, setCursorClasico, rastroPuntero, setRastroPuntero }
}
