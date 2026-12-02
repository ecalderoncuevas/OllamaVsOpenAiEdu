import type { Metadata } from "next"

import { Chat } from "@/components/chat"

export const metadata: Metadata = {
  title: "Modo prueba · Mesa de debate IA",
}

// Debate de ejemplo con un turno por cada una de las 28 expresiones. Usa el
// mismo componente que el debate real.
export default function PruebaPage() {
  return <Chat prueba />
}
