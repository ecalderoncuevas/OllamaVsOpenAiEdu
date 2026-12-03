import type { Metadata } from "next"
import localFont from "next/font/local"

import "./globals.css"
import "@/styles/cursores.css"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

// Departure Mono en toda la página: pixel mono de finales de los 90 y
// principios de los 2000. Nítida a 11 y 22 px (su rejilla es de 11 px).
// Licencia OFL (app/fonts/DepartureMono-OFL.txt).
const departure = localFont({
  src: "./fonts/DepartureMono-Regular.otf",
  variable: "--fuente-departure",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
  // Sin ajuste a Arial: su respaldo es una monoespaciada.
  adjustFontFallback: false,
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
      className={cn("antialiased", departure.variable)}
    >
      <body>
        {/* Modo del sistema por defecto; la elección se guarda. next-themes
            pone data-tema antes de pintar, así que no hay parpadeo. */}
        <ThemeProvider
          attribute="data-tema"
          value={{ light: "claro", dark: "oscuro" }}
          storageKey="tema"
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
