/**
 * Historial de debates guardado en el navegador (localStorage).
 *
 * - Cada debate terminado se guarda con su pregunta, personalidades y turnos (ya validados por el servidor).
 * - "Eliminar" NO borra: manda el debate a la Papelera (marca `eliminado` con la fecha).
 * - Desde la Papelera se puede Restaurar o Eliminar definitivamente.
 * - Se guardan como máximo 30 debates activos (los más antiguos se descartan) y 30 en la Papelera.
 * - Los debates del modo prueba NO se guardan.
 *
 * Cualquier cambio lanza el evento 'historial-cambiado' para que las ventanas Historial y Papelera se refresquen.
 */

import type { Turno } from "@/lib/debate"

export interface DebateGuardado {
  id: string
  /** Fecha del debate (ISO) */
  fecha: string
  pregunta: string
  personalidadOpenAI: string
  personalidadMistral: string
  /** Turnos en orden; el último puede ser la conclusión de DeepSeek */
  turnos: Turno[]
  /** Fecha en que se mandó a la Papelera (ISO). Si no existe, está en el historial. */
  eliminado?: string
}

const CLAVE = "mesaDebate.historial.v1"
const MAX_ACTIVOS = 30
const MAX_PAPELERA = 30
export const EVENTO_CAMBIO = "historial-cambiado"
export const EVENTO_ABRIR = "abrir-debate-guardado"

/** El texto guardado tal cual (o null). Sirve de "foto" estable para useSyncExternalStore. */
export function leerCrudo(): string | null {
  try {
    return localStorage.getItem(CLAVE)
  } catch {
    return null
  }
}

/** Convierte el texto guardado en la lista (vacía si falta o está roto). */
export function parsear(crudo: string | null): DebateGuardado[] {
  try {
    const datos: unknown = crudo ? JSON.parse(crudo) : []
    return Array.isArray(datos)
      ? datos.filter(
          (d): d is DebateGuardado =>
            typeof d?.id === "string" &&
            typeof d?.fecha === "string" &&
            typeof d?.pregunta === "string" &&
            Array.isArray(d?.turnos)
        )
      : []
  } catch {
    return []
  }
}

function leerTodo(): DebateGuardado[] {
  return parsear(leerCrudo())
}

function guardarTodo(lista: DebateGuardado[]) {
  // Si no cabe (cuota llena), se van quitando los más antiguos hasta que quepa
  let copia = [...lista]
  for (;;) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(copia)) // también guarda la lista vacía
      break
    } catch {
      if (copia.length === 0) break // ni vacía cabe: localStorage no disponible
      copia = copia.slice(0, -1)
    }
  }
  window.dispatchEvent(new Event(EVENTO_CAMBIO))
}

function recortar(lista: DebateGuardado[]): DebateGuardado[] {
  const activos = soloHistorial(lista).slice(0, MAX_ACTIVOS)
  const papelera = soloPapelera(lista).slice(0, MAX_PAPELERA)
  return [...activos, ...papelera]
}

function nuevoId() {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`
  }
}

/** Debates del historial, del más reciente al más antiguo */
export function soloHistorial(lista: DebateGuardado[]): DebateGuardado[] {
  return lista
    .filter((d) => !d.eliminado)
    .sort((a, b) => b.fecha.localeCompare(a.fecha)) // estable: con la misma fecha, el último guardado primero
}

/** Debates de la Papelera, del último eliminado al primero */
export function soloPapelera(lista: DebateGuardado[]): DebateGuardado[] {
  return lista
    .filter((d) => d.eliminado)
    .sort((a, b) => b.eliminado!.localeCompare(a.eliminado!))
}

function buscarDebate(id: string): DebateGuardado | undefined {
  return leerTodo().find((d) => d.id === id)
}

/** Guardar un debate terminado. Se llama cuando llegan los turnos del servidor (no en el modo prueba). */
export function guardarDebate(
  datos: Omit<DebateGuardado, "id" | "fecha" | "eliminado">
): DebateGuardado | null {
  if (!datos.turnos.length) return null
  const debate: DebateGuardado = {
    ...datos,
    id: nuevoId(),
    fecha: new Date().toISOString(),
  }
  guardarTodo(recortar([debate, ...leerTodo()]))
  return debate
}

/** Cambiar los turnos de un debate guardado (la conclusión hecha con el Ollama del equipo llega después). */
export function actualizarTurnos(id: string, turnos: Turno[]) {
  const lista = leerTodo()
  if (!lista.some((d) => d.id === id)) return
  guardarTodo(lista.map((d) => (d.id === id ? { ...d, turnos } : d)))
}

/** Mandar a la Papelera */
export function eliminarDebate(id: string) {
  const ahora = new Date().toISOString()
  guardarTodo(
    recortar(
      leerTodo().map((d) => (d.id === id ? { ...d, eliminado: ahora } : d))
    )
  )
}

/** Mandar TODO el historial a la Papelera */
export function vaciarHistorial() {
  const ahora = new Date().toISOString()
  guardarTodo(
    recortar(
      leerTodo().map((d) => (d.eliminado ? d : { ...d, eliminado: ahora }))
    )
  )
}

/** Sacar de la Papelera y devolver al historial */
export function restaurarDebate(id: string) {
  guardarTodo(
    recortar(
      leerTodo().map((d) => {
        if (d.id !== id) return d
        const { eliminado: _fuera, ...resto } = d
        void _fuera
        return resto
      })
    )
  )
}

/** Borrar para siempre un debate de la Papelera */
export function eliminarDefinitivamente(id: string) {
  guardarTodo(leerTodo().filter((d) => d.id !== id))
}

/** Vaciar la Papelera (borra para siempre todo lo que hay en ella) */
export function vaciarPapelera() {
  guardarTodo(leerTodo().filter((d) => !d.eliminado))
}

/*
 * Abrir un debate guardado en la Mesa de debate.
 * Se guarda como "pendiente" por si quien lo abre todavía no escucha el evento:
 * al montarse, llama a tomarDebatePendiente() y lo abre.
 */
let pendiente: string | null = null

/** Pide a la Mesa de debate que abra un debate guardado en modo lectura */
export function pedirAbrirDebate(id: string) {
  pendiente = id
  window.dispatchEvent(new CustomEvent<string>(EVENTO_ABRIR, { detail: id }))
}

/** Devuelve (y borra) el debate pendiente de abrir, si lo hay */
export function tomarDebatePendiente(): DebateGuardado | null {
  const id = pendiente
  pendiente = null
  return id ? (buscarDebate(id) ?? null) : null
}

/** "3 dic, 18:42" */
export function formatearFecha(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-ES", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso))
  } catch {
    return iso
  }
}
