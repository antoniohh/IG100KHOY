import { useId } from 'react'
import type { DailyPoint } from '../lib/api'

export function Sparkline({ points, className = '' }: { points: DailyPoint[]; className?: string }) {
  const id = useId().replace(/:/g, '')
  const width = 600
  const height = 160
  const topPad = 18
  const bottomPad = 14

  if (points.length < 2) {
    return (
      <div className="flex h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 text-center sm:h-40">
        <p className="font-serif text-lg font-bold text-cream">Primer dato registrado</p>
        <p className="max-w-md text-xs leading-relaxed text-mist/65">
          La gráfica de evolución empezará a dibujarse cuando haya lecturas de al menos dos días distintos.
        </p>
      </div>
    )
  }

  const values = points.map((point) => point.followers)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = Math.max(1, max - min)
  const usableHeight = height - topPad - bottomPad
  const stepX = points.length > 1 ? width / (points.length - 1) : 0

  const coords = points.map((point, index) => {
    const x = points.length > 1 ? index * stepX : width / 2
    const y = topPad + (1 - (point.followers - min) / range) * usableHeight
    return [x, y] as const
  })

  const linePath =
    coords.length === 1
      ? `M 0 ${coords[0][1]} L ${width} ${coords[0][1]}`
      : coords.map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`).join(' ')
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Evolución de seguidores durante los últimos días: de ${min} a ${max}`}
        className="h-32 w-full overflow-visible sm:h-40"
      >
        <defs>
          <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff6b4a" stopOpacity="0.34" />
            <stop offset="65%" stopColor="#e13d8a" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#7c5cff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`line-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffc06b" />
            <stop offset="50%" stopColor="#ff6b4a" />
            <stop offset="100%" stopColor="#e13d8a" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((fraction) => (
          <line
            key={fraction}
            x1="0"
            x2={width}
            y1={topPad + usableHeight * fraction}
            y2={topPad + usableHeight * fraction}
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
            strokeDasharray="6 8"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        <path d={areaPath} fill={`url(#area-${id})`} />
        <path
          d={linePath}
          fill="none"
          stroke={`url(#line-${id})`}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  )
}
