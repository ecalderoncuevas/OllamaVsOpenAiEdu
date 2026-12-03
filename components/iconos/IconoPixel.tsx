import { cn } from "@/lib/utils"

// Iconos pixelados dibujados a mano en una cuadrícula de 16 × 16: cada "#" es
// un píxel. Quedan para lo que no es una app: el tema (sol / luna) y la
// Bienvenida. Los iconos de las apps están en IconoApp.
const DIBUJOS = {
  info: [
    "................",
    ".....######.....",
    "...##......##...",
    "..#....##....#..",
    ".#.....##.....#.",
    ".#............#.",
    ".#....###.....#.",
    ".#.....##.....#.",
    ".#.....##.....#.",
    ".#.....##.....#.",
    ".#....####....#.",
    "..#..........#..",
    "...##......##...",
    ".....######.....",
    "................",
    "................",
  ],
  sol: [
    "................",
    ".......##.......",
    "..##...##...##..",
    "..###......###..",
    "...#..####..#...",
    ".....######.....",
    "....########....",
    ".##.########.##.",
    ".##.########.##.",
    "....########....",
    ".....######.....",
    "...#..####..#...",
    "..###......###..",
    "..##...##...##..",
    ".......##.......",
    "................",
  ],
  luna: [
    "................",
    ".....#####......",
    "...####.........",
    "..####..........",
    ".####...........",
    ".####...........",
    "####............",
    "####............",
    "####............",
    "#####...........",
    ".#####.......#..",
    ".#######...###..",
    "..###########...",
    "...#########....",
    ".....#####......",
    "................",
  ],
} satisfies Record<string, string[]>

type NombreIcono = keyof typeof DIBUJOS

// Convierte el dibujo en un único trazado, uniendo los píxeles seguidos de
// cada fila.
function trazado(filas: string[]) {
  let d = ""
  filas.forEach((fila, y) => {
    for (const tramo of fila.matchAll(/#+/g)) {
      d += `M${tramo.index} ${y}h${tramo[0].length}v1h-${tramo[0].length}z`
    }
  })
  return d
}

const TRAZADOS = Object.fromEntries(
  Object.entries(DIBUJOS).map(([nombre, filas]) => [nombre, trazado(filas)])
) as Record<NombreIcono, string>

export function IconoPixel({
  icono,
  className,
}: {
  icono: NombreIcono
  className?: string
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      className={cn("size-3.5", className)}
    >
      <path d={TRAZADOS[icono]} />
    </svg>
  )
}
