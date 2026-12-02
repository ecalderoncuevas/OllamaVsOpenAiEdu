// Catálogo de expresiones de BoopFace. Lo usan el servidor (para validar lo que
// devuelven los modelos) y el navegador (para las etiquetas y el modo prueba).
export const CATALOGO = [
  { valor: "idle", etiqueta: "Reposo" },
  { valor: "bored", etiqueta: "Aburrido" },
  { valor: "waiting-spin", etiqueta: "Espera · giro" },
  { valor: "waiting-wrap", etiqueta: "Espera · vuelta" },
  { valor: "waiting-wave", etiqueta: "Espera · ola" },
  { valor: "input", etiqueta: "Escribiendo" },
  { valor: "affirm", etiqueta: "Asentir" },
  { valor: "success", etiqueta: "Éxito" },
  { valor: "failure", etiqueta: "Fallo" },
  { valor: "wary", etiqueta: "Recelo" },
  { valor: "inspect", etiqueta: "Examinar" },
  { valor: "observe", etiqueta: "Observar" },
  { valor: "think", etiqueta: "Pensar" },
  { valor: "ponder", etiqueta: "Cavilar" },
  { valor: "bow", etiqueta: "Reverencia" },
  { valor: "angry", etiqueta: "Enfado" },
  { valor: "refuse", etiqueta: "Negar" },
  { valor: "shake", etiqueta: "Apartar la vista" },
  { valor: "surprise", etiqueta: "Sorpresa" },
  { valor: "love", etiqueta: "Amor" },
  { valor: "wink", etiqueta: "Guiño" },
  { valor: "smug", etiqueta: "Presumido" },
  { valor: "bounce", etiqueta: "Rebote" },
  { valor: "smug-bounce", etiqueta: "Rebote presumido" },
  { valor: "dizzy", etiqueta: "Mareo" },
  { valor: "random", etiqueta: "Azar" },
  { valor: "sleep", etiqueta: "Dormir" },
  { valor: "wake", etiqueta: "Despertar" },
] as const // 28 estados

export type Expresion = (typeof CATALOGO)[number]["valor"]

export const VALORES: readonly Expresion[] = CATALOGO.map((e) => e.valor)

// Expresión que se usa cuando falta o no está en el catálogo.
export const EXPRESION_POR_DEFECTO: Expresion = "idle"

export function esExpresion(valor: unknown): valor is Expresion {
  return typeof valor === "string" && (VALORES as string[]).includes(valor)
}

export function validarExpresion(valor: unknown): Expresion {
  return esExpresion(valor) ? valor : EXPRESION_POR_DEFECTO
}

export function etiquetaDe(valor: string): string {
  return CATALOGO.find((e) => e.valor === valor)?.etiqueta ?? "Reposo"
}

// Esquema JSON de una intervención. Los proveedores que lo admiten obligan al
// modelo a respetarlo; aun así, el servidor vuelve a validar la respuesta.
export const ESQUEMA_INTERVENCION = {
  type: "object",
  properties: {
    texto: { type: "string" },
    expresion: { type: "string", enum: [...VALORES] },
  },
  required: ["texto", "expresion"],
  additionalProperties: false,
}

// Lee la respuesta de un modelo: {"texto": "...", "expresion": "..."}.
// Nunca pierde el texto: si el JSON está roto, la respuesta entera es el
// texto; si la expresión falta o no existe, se usa "idle".
export function leerIntervencion(respuestaCruda: string): {
  texto: string
  expresion: Expresion
} {
  let texto = respuestaCruda.trim()
  let expresion: unknown

  try {
    const datos: unknown = JSON.parse(respuestaCruda)
    if (typeof datos === "object" && datos !== null) {
      const { texto: t, expresion: e } = datos as Record<string, unknown>
      if (typeof t === "string" && t.trim()) texto = t.trim()
      expresion = e
    }
  } catch {
    // JSON roto: se conserva la respuesta como texto y la expresión queda vacía.
  }

  return { texto, expresion: validarExpresion(expresion) }
}
