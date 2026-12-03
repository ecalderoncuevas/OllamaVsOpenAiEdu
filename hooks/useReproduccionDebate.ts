"use client"

/**
 * Reproduce el debate turno a turno, como una conversación real:
 *
 *   "OpenAI está escribiendo…" (0,9 s) → aparece el texto palabra a palabra → pausa (1,2 s)
 *   → "Mistral está escribiendo…" → … y así hasta el último turno.
 *
 * Al empezar a mostrarse cada turno se ejecuta `reproducir(turno)`, que hace
 * avatar.play(turno.expresion) en el avatar de turno.modelo (requisito del enunciado).
 *
 * Botones:
 *  - SIGUIENTE: si está "escribiendo…" → muestra ya el turno · si se está animando → 1er clic lo termina
 *               · si ya estaba completo → pasa al siguiente turno.
 *  - ANTERIOR:  vuelve al turno anterior con el texto completo (sin volver a animarlo) y repite su expresión.
 *               Mientras se leen turnos anteriores, el avance automático se PAUSA; se reanuda al volver al último.
 *  - IR:        clic en un turno ya visto: pasa a ser el activo (como Anterior/Siguiente).
 *  - REPETIR:   vuelve a reproducir la expresión del turno activo.
 *
 * Movimiento reducido: sin "escribiendo…", sin animación y SIN avance automático (se avanza con Siguiente).
 *
 * MODO LECTURA (todoVisible = true): para abrir un debate del Historial. Se ven todos los turnos completos,
 * sin "escribiendo…", sin animación y sin avance automático; el activo empieza en el primero y su avatar
 * hace la expresión. Anterior/Siguiente/Repetir funcionan igual (y reproducen la expresión).
 *
 * Sirve igual para el debate real y para el modo prueba (misma lógica de reproducción).
 * Si llegan turnos nuevos más tarde (la conclusión moderada desde el navegador), continúa con ellos.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react"

import type { Modelo, Turno } from "@/lib/debate"

type Fase = "esperando" | "escribiendo" | "animando" | "quieto"

const PAUSA_ESCRIBIENDO_MS = 900 // duración del "está escribiendo…"
const PAUSA_ENTRE_TURNOS_MS = 1200 // pausa después de terminar un turno

interface Opciones {
  turnos: Turno[]
  /** Cambia (un contador) cada vez que empieza un debate nuevo */
  claveDebate: string | number
  /** Hace avatar.play(turno.expresion) en el avatar de turno.modelo */
  reproducir: (turno: Turno) => void
  /** prefers-reduced-motion */
  reducido: boolean
  /** Modo lectura (debate abierto desde el Historial): todo visible, sin animación ni avance automático */
  todoVisible?: boolean
}

export type ReproduccionDebate = ReturnType<typeof useReproduccionDebate>

export function useReproduccionDebate({
  turnos,
  claveDebate,
  reproducir,
  reducido,
  todoVisible = false,
}: Opciones) {
  const [visibles, setVisibles] = useState(0) // cuántos turnos se ven (los primeros N)
  const [activo, setActivo] = useState(-1) // índice del turno activo
  const [fase, setFase] = useState<Fase>("esperando")

  // Valores "vivos" para los temporizadores (evita cierres con datos viejos)
  const r = useRef({
    visibles: 0,
    activo: -1,
    fase: "esperando" as Fase,
    turnos,
    reproducir,
    reducido,
    todoVisible,
    temporizador: undefined as ReturnType<typeof setTimeout> | undefined,
  })
  // Antes que los demás efectos, que ya leen los valores nuevos.
  useLayoutEffect(() => {
    r.current.turnos = turnos
    r.current.reproducir = reproducir
    r.current.reducido = reducido
    r.current.todoVisible = todoVisible
  })

  function fijar(v: number, a: number, f: Fase) {
    r.current.visibles = v
    r.current.activo = a
    r.current.fase = f
    setVisibles(v)
    setActivo(a)
    setFase(f)
  }

  function limpiar() {
    if (r.current.temporizador) clearTimeout(r.current.temporizador)
    r.current.temporizador = undefined
  }

  /** Muestra el turno i (el siguiente que aún no se veía). */
  function revelar(i: number, conEscribiendo: boolean) {
    limpiar()
    const { turnos: lista, reducido: sinMovimiento } = r.current
    if (i >= lista.length) return

    const empezar = () => {
      r.current.temporizador = undefined
      fijar(i + 1, i, sinMovimiento ? "quieto" : "animando")
      r.current.reproducir(lista[i])
    }

    if (conEscribiendo && !sinMovimiento) {
      fijar(r.current.visibles, r.current.activo, "escribiendo")
      r.current.temporizador = setTimeout(empezar, PAUSA_ESCRIBIENDO_MS)
    } else {
      empezar()
    }
  }

  /** Modo lectura: mostrar todos los turnos completos y activar el primero */
  function mostrarTodo() {
    limpiar()
    const lista = r.current.turnos
    if (!lista.length) return
    fijar(lista.length, 0, "quieto")
    r.current.reproducir(lista[0])
  }

  /** Primer turno de un debate: con "escribiendo…" o, en modo lectura, todos a la vez. */
  function empezarDebate() {
    if (r.current.todoVisible) mostrarTodo()
    else revelar(0, true)
  }

  /** Si toca, programa el siguiente turno automáticamente. */
  function programarSiguiente() {
    limpiar()
    if (r.current.todoVisible) return // modo lectura: nunca avanza solo
    const {
      activo: a,
      visibles: v,
      turnos: lista,
      reducido: sinMovimiento,
    } = r.current
    if (sinMovimiento) return // con movimiento reducido se avanza con Siguiente
    if (a !== v - 1) return // está leyendo un turno anterior: pausa
    if (v >= lista.length) return // no hay más turnos (de momento)
    r.current.temporizador = setTimeout(
      () => revelar(v, true),
      PAUSA_ENTRE_TURNOS_MS
    )
  }

  /** Lo llama TextoTurno cuando termina la animación palabra a palabra. */
  function alTerminarAnimacion() {
    if (r.current.fase !== "animando") return
    fijar(r.current.visibles, r.current.activo, "quieto")
    programarSiguiente()
  }

  function siguiente() {
    const { fase: f, activo: a, visibles: v, turnos: lista } = r.current

    // Salta el "escribiendo…"
    if (f === "escribiendo") {
      revelar(v, false)
      return
    }
    // 1er clic: termina el texto
    if (f === "animando") {
      fijar(v, a, "quieto")
      programarSiguiente()
      return
    }

    limpiar()
    // Estaba leyendo uno anterior: avanza entre los ya vistos
    if (a < v - 1) {
      const n = a + 1
      fijar(v, n, "quieto")
      r.current.reproducir(lista[n])
      // Ha vuelto al último: se reanuda el automático
      if (n === v - 1) programarSiguiente()
      return
    }
    // 2º clic: siguiente turno sin esperar
    if (v < lista.length) revelar(v, false)
  }

  function anterior() {
    const { fase: f, activo: a, visibles: v, turnos: lista } = r.current
    limpiar()
    if (a <= 0) {
      if (f !== "quieto" && f !== "esperando") fijar(v, a, "quieto")
      return
    }
    const n = a - 1
    fijar(v, n, "quieto")
    r.current.reproducir(lista[n]) // también al retroceder (lo pide la rúbrica)
  }

  /** Clic en un turno ya visible: pasa a ser el activo. */
  function ir(i: number) {
    const { fase: f, activo: a, visibles: v, turnos: lista } = r.current
    if (i < 0 || i >= v) return
    if (i === a) {
      // Clic en el texto que se está escribiendo: lo termina (como Siguiente)
      if (f === "animando") siguiente()
      return
    }
    limpiar()
    fijar(v, i, "quieto")
    r.current.reproducir(lista[i])
    if (i === v - 1) programarSiguiente()
  }

  function repetir() {
    const { activo: a, turnos: lista } = r.current
    if (a >= 0 && lista[a]) r.current.reproducir(lista[a])
  }

  // Debate nuevo: reiniciar. Es un efecto porque también para los
  // temporizadores del debate anterior.
  useEffect(() => {
    limpiar()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fijar(0, -1, "esperando")
    if (r.current.turnos.length > 0) empezarDebate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveDebate])

  // Llegan turnos (respuesta del servidor): empezar o continuar
  useEffect(() => {
    const { fase: f, visibles: v } = r.current
    if (turnos.length === 0) return
    if (v === 0 && f === "esperando") {
      empezarDebate()
      return
    }
    if (f === "quieto" && !r.current.temporizador) programarSiguiente()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnos.length])

  // Limpiar al desmontar
  useEffect(() => () => limpiar(), [])

  const escribiendo: Modelo | null =
    fase === "escribiendo" ? (turnos[visibles]?.modelo ?? null) : null

  return {
    /** Turnos que se pintan: turnos.slice(0, visibles) */
    visibles,
    /** Índice del turno activo (borde + "Turno activo") */
    activo,
    /** Modelo que está "escribiendo…" ahora (o null) */
    escribiendo,
    /** ¿Se anima el texto del turno i? Solo el último, mientras está en fase "animando". */
    debeAnimar: (i: number) =>
      fase === "animando" && i === activo && i === visibles - 1,
    hayAnterior: activo > 0,
    haySiguiente:
      fase === "escribiendo" ||
      fase === "animando" ||
      activo < visibles - 1 ||
      visibles < turnos.length,
    siguiente,
    anterior,
    ir,
    repetir,
    alTerminarAnimacion,
  }
}
