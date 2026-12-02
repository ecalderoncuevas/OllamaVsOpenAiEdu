import { MODELOS, type Modelo, type Moderation, type Turno } from "@/lib/debate"
import { CATALOGO, leerIntervencion } from "@/lib/expresiones"

// Modo prueba: un turno por cada expresión del catálogo, repartidos entre los
// tres avatares. Se muestra con el mismo componente, la misma navegación y la
// misma función de reproducción que un debate real; solo cambia de dónde
// salen los turnos.

export const PREGUNTA_EJEMPLO = "Prueba de las 28 expresiones de BoopFace"

const ROTACION: Modelo[] = ["openai", "mistral", "deepseek"]

const TURNOS_CATALOGO: Turno[] = CATALOGO.map((e, i) => {
  // "Despertar" solo se ve en un avatar dormido: lo hace el mismo avatar que
  // se ha dormido en el turno anterior.
  const posicion = e.valor === "wake" ? i - 1 : i
  const modelo = ROTACION[posicion % ROTACION.length]
  return {
    modelo,
    personalidad: modelo === "deepseek" ? "moderadora" : "prueba",
    texto: `Prueba ${i + 1} de ${CATALOGO.length} · ${e.etiqueta}. El avatar de ${MODELOS[modelo].name} debe reproducir «${e.valor}».`,
    expresion: e.valor,
  }
})

// Respuesta inventada con una expresión que no existe. Pasa por la misma
// función que usa el servidor con OpenAI y Mistral (leerIntervencion): el
// texto se conserva y la expresión pasa a "idle".
const RESPUESTA_INVALIDA = JSON.stringify({
  texto:
    "Este turno llega con la expresión «feliz», que no está en el catálogo. El avatar de Mistral se queda en reposo y este texto se ve completo.",
  expresion: "feliz",
})

const TURNO_INVALIDO: Turno = {
  modelo: "mistral",
  personalidad: "prueba",
  ...leerIntervencion(RESPUESTA_INVALIDA),
}

// Así se ve la conclusión de la moderadora sin necesidad de Ollama.
const CONCLUSION_EJEMPLO: Moderation = {
  modelo: "deepseek",
  personalidad: "moderadora",
  texto:
    "Fin de la prueba. Así aparece la conclusión de la moderadora al terminar un debate real.",
  expresion: "success",
  agreements: [
    "Los tres avatares comparten estilo y se distinguen por su color y por la forma de la cabeza.",
  ],
  disagreements: [
    "OpenAI defiende una cabeza más cuadrada, mientras que Mistral defiende una intermedia.",
  ],
  openQuestion: "¿Qué expresión elegirá cada modelo en tu próximo debate?",
}

export const DEBATE_EJEMPLO: Turno[] = [
  ...TURNOS_CATALOGO,
  TURNO_INVALIDO,
  CONCLUSION_EJEMPLO,
]
