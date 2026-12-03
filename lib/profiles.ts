// Solo lo que necesita ver el navegador: el nombre y una línea que resume cómo
// argumenta. Las instrucciones completas de cada perfil están en
// lib/server/personalities.ts.
export const PROFILES = {
  conservadora: {
    label: "Conservadora, de derechas",
    descripcion: "Defiende la tradición, el orden y el mercado",
  },
  liberal: {
    label: "Liberal clásica",
    descripcion: "Pone por delante la libertad individual",
  },
  progresista: {
    label: "Progresista, de izquierdas",
    descripcion: "Prioriza lo social y lo público",
  },
  ecologista: {
    label: "Ecologista",
    descripcion: "Piensa primero en el planeta y el largo plazo",
  },
} as const

export type ProfileId = keyof typeof PROFILES

export const PROFILE_IDS = Object.keys(PROFILES) as ProfileId[]

// Object.hasOwn evita aceptar nombres heredados, como "toString".
export function isProfileId(value: unknown): value is ProfileId {
  return typeof value === "string" && Object.hasOwn(PROFILES, value)
}
