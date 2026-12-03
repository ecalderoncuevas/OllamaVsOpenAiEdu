// Iconos de cada app. Las imágenes están en /public/icons/ a 96×96 (el doble
// de 48, para pantallas retina).

export type IdIcono =
  | "debate"
  | "prueba"
  | "manual"
  | "comprobar"
  | "expresiones"
  | "historial"
  | "papelera"

// Los nombres de las apps están en lib/ventanas.ts (APPS).
export const ICONOS: Record<IdIcono, { src: string | null }> = {
  debate: { src: "/icons/debate.png" },
  prueba: { src: "/icons/prueba.png" },
  manual: { src: "/icons/manual.png" },
  comprobar: { src: "/icons/comprobar.png" },
  // Es un avatar BoopFace (components/iconos/IconoExpresiones.tsx)
  expresiones: { src: null },
  historial: { src: "/icons/historial.png" },
  papelera: { src: "/icons/papelera.png" },
}
