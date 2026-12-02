import type { Metadata } from "next"
import { IBM_Plex_Mono, Inter, VT323 } from "next/font/google"

import "./globals.css"
import { Escritorio } from "@/components/escritorio"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

// Mensajes, botones y pregunta.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })

// Solo títulos cortos de ventana: nunca el texto de los mensajes.
const vt323 = VT323({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-vt323",
})

// Horas, contador de turno y barra de estado.
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-plex",
})

export const metadata: Metadata = {
  title: "Mesa de debate IA",
  description:
    "OpenAI y Mistral debaten y DeepSeek modera, con avatares BoopFace que muestran el tono de cada turno.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        inter.variable,
        vt323.variable,
        plexMono.variable
      )}
    >
      <body>
        {/* Modo del sistema por defecto; la elección se guarda. next-themes
            pone data-tema antes de pintar, así que no hay parpadeo. */}
        <ThemeProvider
          attribute="data-tema"
          value={{ light: "claro", dark: "oscuro" }}
          storageKey="tema"
        >
          <Escritorio>{children}</Escritorio>
        </ThemeProvider>
      </body>
    </html>
  )
}
