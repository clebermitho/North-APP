import { useId } from 'react'

export interface Point {
  x: string   // rótulo (ex.: data curta)
  y: number
}

/** Gráfico de linha leve em SVG (sem biblioteca), com área, pontos e eixo Y mínimo/máximo. */
export function LineChart({
  points, height = 180, unit = '', color = 'var(--accent)', decimals = 1,
}: { points: Point[]; height?: number; unit?: string; color?: string; decimals?: number }) {
  const gid = useId().replace(/:/g, '')
  const width = 340
  const pad = { top: 16, right: 12, bottom: 24, left: 38 }

  if (points.length === 0) return null

  const ys = points.map((p) => p.y)
  let min = Math.min(...ys)
  let max = Math.max(...ys)
  if (max - min < 1) { min -= 0.5; max += 0.5 }
  const span = max - min
  min -= span * 0.12
  max += span * 0.12

  const iw = width - pad.left - pad.right
  const ih = height - pad.top - pad.bottom
  const x = (i: number) => pad.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => pad.top + (1 - (v - min) / (max - min)) * ih

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1).toFixed(1)},${pad.top + ih} L${x(0).toFixed(1)},${pad.top + ih} Z`
  const fmt = (v: number) => v.toFixed(decimals).replace('.', ',')
  const ticks = [max, (max + min) / 2, min]
  const labelEvery = Math.max(1, Math.ceil(points.length / 6))

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Gráfico de evolução">
      <defs>
        <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray="3 4" />
          <text x={pad.left - 6} y={y(t) + 4} textAnchor="end">{fmt(t)}</text>
        </g>
      ))}
      <path d={area} fill={`url(#g${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.y)} r={i === points.length - 1 ? 4.5 : 3} fill={i === points.length - 1 ? color : 'var(--surface)'} stroke={color} strokeWidth="2">
            <title>{`${p.x}: ${fmt(p.y)}${unit}`}</title>
          </circle>
          {(i % labelEvery === 0 || i === points.length - 1) && (
            <text x={x(i)} y={height - 6} textAnchor="middle">{p.x}</text>
          )}
        </g>
      ))}
    </svg>
  )
}
