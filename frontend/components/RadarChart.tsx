"use client"

interface AbilityScores {
  hands_on: number
  logical: number
  research: number
  collaboration: number
  resilience: number
  presentation: number
}

const LABELS: Record<keyof AbilityScores, string> = {
  hands_on: "动手实践",
  logical: "逻辑思维",
  research: "研究能力",
  collaboration: "协作能力",
  resilience: "抗挫力",
  presentation: "表达能力",
}

const KEYS = Object.keys(LABELS) as (keyof AbilityScores)[]

interface Props {
  scores: AbilityScores
  size?: number
  maxScore?: number
}

export default function RadarChart({ scores, size = 240, maxScore = 30 }: Props) {
  const cx = size / 2
  const cy = size / 2
  const r = size * 0.35
  const labelR = size * 0.47
  const n = KEYS.length

  function getPoint(index: number, value: number): [number, number] {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2
    const ratio = Math.min(value / maxScore, 1)
    return [cx + r * ratio * Math.cos(angle), cy + r * ratio * Math.sin(angle)]
  }

  function getLabelPos(index: number): [number, number] {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2
    return [cx + labelR * Math.cos(angle), cy + labelR * Math.sin(angle)]
  }

  const gridLevels = [0.25, 0.5, 0.75, 1]

  const dataPoints = KEYS.map((k, i) => getPoint(i, scores[k]))
  const dataPath = dataPoints.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ") + " Z"

  // Labels sit outside the size×size box; pad the viewBox so they don't clip.
  const pad = 26
  const outer = size + pad * 2

  return (
    <svg width={outer} height={outer} viewBox={`${-pad} ${-pad} ${outer} ${outer}`}>
      {/* Grid */}
      {gridLevels.map((level) => {
        const pts = KEYS.map((_, i) => {
          const angle = (Math.PI * 2 * i) / n - Math.PI / 2
          return `${cx + r * level * Math.cos(angle)},${cy + r * level * Math.sin(angle)}`
        })
        return (
          <polygon
            key={level}
            points={pts.join(" ")}
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="1"
          />
        )
      })}
      {/* Axes */}
      {KEYS.map((_, i) => {
        const [x, y] = getPoint(i, maxScore)
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#E5E7EB" strokeWidth="1" />
      })}
      {/* Data polygon */}
      <path d={dataPath} fill="#3B82F620" stroke="#3B82F6" strokeWidth="2" />
      {/* Data points */}
      {dataPoints.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill="#3B82F6" />
      ))}
      {/* Labels */}
      {KEYS.map((k, i) => {
        const [lx, ly] = getLabelPos(i)
        return (
          <text
            key={k}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fill="#374151"
          >
            {LABELS[k]}
          </text>
        )
      })}
    </svg>
  )
}
