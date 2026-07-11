import { motion } from 'motion-solidjs'
import { For } from 'solid-js'

export const meta = {
  slug: 'svg-path-shapes',
  title: 'SVG path — draw shapes',
  category: 'svg',
  description: 'A grid of shapes drawn in with staggered pathLength + opacity.',
  tag: 'pathLength',
} as const

const initial = { pathLength: 0 }
const animate = { pathLength: 1 }

type Shape =
  | { kind: 'circle'; cx: number; cy: number; r: number; stroke: string; delay: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; delay: number }
  | {
      kind: 'rect'
      x: number
      y: number
      w: number
      h: number
      rx: number
      stroke: string
      delay: number
    }

const shapes: Shape[] = [
  { kind: 'circle', cx: 100, cy: 100, r: 80, stroke: '#ff0088', delay: 0.25 },
  { kind: 'line', x1: 220, y1: 30, x2: 360, y2: 170, stroke: '#8df0cc', delay: 0.5 },
  { kind: 'line', x1: 220, y1: 170, x2: 360, y2: 30, stroke: '#8df0cc', delay: 0.625 },
  { kind: 'rect', x: 410, y: 30, w: 140, h: 140, rx: 20, stroke: '#0d63f8', delay: 0.75 },
  { kind: 'circle', cx: 100, cy: 300, r: 80, stroke: '#0d63f8', delay: 0.5 },
  { kind: 'line', x1: 220, y1: 230, x2: 360, y2: 370, stroke: '#ff0088', delay: 0.75 },
  { kind: 'line', x1: 220, y1: 370, x2: 360, y2: 230, stroke: '#ff0088', delay: 0.875 },
  { kind: 'rect', x: 410, y: 230, w: 140, h: 140, rx: 20, stroke: '#8df0cc', delay: 1 },
  { kind: 'circle', cx: 100, cy: 500, r: 80, stroke: '#8df0cc', delay: 0.75 },
  { kind: 'line', x1: 220, y1: 430, x2: 360, y2: 570, stroke: '#0d63f8', delay: 1 },
  { kind: 'line', x1: 220, y1: 570, x2: 360, y2: 430, stroke: '#0d63f8', delay: 1.125 },
  { kind: 'rect', x: 410, y: 430, w: 140, h: 140, rx: 20, stroke: '#ff0088', delay: 1.25 },
]

export default function SvgPathShapes() {
  return (
    <svg viewBox="0 0 600 600" class="h-64 w-64">
      <For each={shapes}>
        {(s) => {
          const shape = s
          const transition = { delay: shape.delay, duration: 1.2, ease: 'easeInOut' as const }
          if (shape.kind === 'circle') {
            return (
              <motion.circle
                cx={shape.cx}
                cy={shape.cy}
                r={shape.r}
                stroke={shape.stroke}
                initial={initial}
                animate={animate}
                transition={transition}
                stroke-width="10"
                stroke-linecap="round"
                fill="transparent"
              />
            )
          }
          if (shape.kind === 'line') {
            return (
              <motion.line
                x1={shape.x1}
                y1={shape.y1}
                x2={shape.x2}
                y2={shape.y2}
                stroke={shape.stroke}
                initial={initial}
                animate={animate}
                transition={transition}
                stroke-width="10"
                stroke-linecap="round"
                fill="transparent"
              />
            )
          }
          return (
            <motion.rect
              x={shape.x}
              y={shape.y}
              width={shape.w}
              height={shape.h}
              rx={shape.rx}
              stroke={shape.stroke}
              initial={initial}
              animate={animate}
              transition={transition}
              stroke-width="10"
              stroke-linecap="round"
              fill="transparent"
            />
          )
        }}
      </For>
    </svg>
  )
}
