// Solo lo que necesita ver el navegador. Las instrucciones completas de cada
// perfil están en lib/server/personalities.ts.
export const PROFILES = {
  conservadora: { label: "Conservadora, de derechas" },
  liberal: { label: "Liberal clásica" },
  progresista: { label: "Progresista, de izquierdas" },
  ecologista: { label: "Ecologista" },
} as const

export type ProfileId = keyof typeof PROFILES

export const PROFILE_IDS = Object.keys(PROFILES) as ProfileId[]

// Object.hasOwn evita aceptar nombres heredados, como "toString".
export function isProfileId(value: unknown): value is ProfileId {
  return typeof value === "string" && Object.hasOwn(PROFILES, value)
}
