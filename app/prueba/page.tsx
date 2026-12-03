import { redirect } from "next/navigation"

// La dirección antigua del modo prueba sigue funcionando: abre el escritorio
// con la ventana "Modo prueba · 28" delante.
export default function PruebaPage() {
  redirect("/?app=prueba")
}
