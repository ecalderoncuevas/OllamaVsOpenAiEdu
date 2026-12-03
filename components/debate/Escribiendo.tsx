"use client"

/** "OpenAI está escribiendo…" con los tres puntitos, como en MSN Messenger. */

import type { Ref } from "react"

import { MODELOS, type Modelo } from "@/lib/debate"

import estilos from "./debate-v3.module.css"

interface Props {
  modelo: Modelo
  ref?: Ref<HTMLDivElement>
}

export default function Escribiendo({ modelo, ref }: Props) {
  return (
    <div
      ref={ref}
      className={`${estilos.escribiendo} ${estilos[modelo]}`}
      role="status"
    >
      <span className={estilos.escribiendoNombre}>{MODELOS[modelo].name}</span>{" "}
      está escribiendo
      <span className={estilos.puntos} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  )
}
