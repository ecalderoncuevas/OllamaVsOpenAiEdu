// Pone el reloj de arena (html[data-cargando="true"]) mientras dura la tarea.
// Admite varias cargas a la vez: se quita cuando terminan todas.
let cargasActivas = 0

export async function conReloj<T>(tarea: Promise<T>): Promise<T> {
  cargasActivas++
  document.documentElement.dataset.cargando = "true"
  try {
    return await tarea
  } finally {
    cargasActivas--
    if (cargasActivas === 0) delete document.documentElement.dataset.cargando
  }
}
