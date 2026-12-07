"use client"

import { useEffect, useState, useRef } from "react"
import { api, type TimelineEntry } from "@/lib/api"

const STAGE_NAMES = ["问题发现", "深入理解", "探索方案", "方案设计", "动手实践", "测试评估", "展示交流"]

const DOT_COLORS: Record<string, { fill: string; stroke: string }> = {
  student_input:   { fill: "#DBEAFE", stroke: "#1E40AF" },
  ai_response:     { fill: "#F3F4F6", stroke: "#6B7280" },
  stage_submit:    { fill: "#D1FAE5", stroke: "#065F46" },
  stage_revision:  { fill: "#FEF3C7", stroke: "#92400E" },
  teacher_comment: { fill: "#FEF3C7", stroke: "#92400E" },
  failure_record:  { fill: "#FEE2E2", stroke: "#991B1B" },
  bug_fix:         { fill: "#EDE9FE", stroke: "#5B21B6" },
  reflection:      { fill: "#CFFAFE", stroke: "#164E63" },
}

interface TooltipState {
  x: number
  y: number
  entry: TimelineEntry
}

interface IterationViewProps {
  projectId: string
}

export function IterationView({ projectId }: IterationViewProps) {
  const [entries, setEntries] = useState<TimelineEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    setLoading(true)
    api.timeline.list(projectId)
      .then(setEntries)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [projectId])

  if (loading) return <div className="text-[12px] text-[#9CA3AF] p-4">加载中…</div>

  if (entries.length === 0) {
    return (
      <div className="text-center text-[12px] text-[#9CA3AF] py-8">
        暂无迭代记录。开始对话和修改后，螺旋轨迹会出现在这里。
      </div>
    )
  }

  // Layout constants
  const LABEL_W = 72
  const PAD_TOP = 16
  const PAD_BOT = 16
  const PAD_RIGHT = 16
  const ROW_H = 52    // height per stage row
  const SVG_H = PAD_TOP + 7 * ROW_H + PAD_BOT
  const SVG_W_MIN = 500

  // Map entries to (x, y) coordinates
  const timestamps = entries.map(e => new Date(e.created_at).getTime())
  const tMin = timestamps[0]
  const tMax = timestamps[timestamps.length - 1]
  const tRange = tMax - tMin || 1

  const chartW = Math.max(SVG_W_MIN - LABEL_W - PAD_RIGHT, entries.length * 40)
  const svgW = LABEL_W + chartW + PAD_RIGHT

  function getX(ts: number) {
    return LABEL_W + (chartW * (ts - tMin)) / tRange
  }

  function getY(stageNum: number) {
    return PAD_TOP + (stageNum - 1) * ROW_H + ROW_H / 2
  }

  const points = entries.map((entry, i) => ({
    entry,
    x: getX(timestamps[i]),
    y: getY(entry.stage_number),
    color: DOT_COLORS[entry.entry_type] ?? { fill: "#F3F4F6", stroke: "#6B7280" },
  }))

  // Build path segments between consecutive points
  const paths: { d: string; isArc: boolean }[] = []
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    if (prev.entry.stage_number !== curr.entry.stage_number) {
      // Arc between different stages
      const dy = curr.y - prev.y
      const mx = (prev.x + curr.x) / 2
      const my = (prev.y + curr.y) / 2 - Math.abs(dy) * 0.4 - 8
      paths.push({ d: `M ${prev.x} ${prev.y} Q ${mx} ${my} ${curr.x} ${curr.y}`, isArc: true })
    } else {
      paths.push({ d: `M ${prev.x} ${prev.y} L ${curr.x} ${curr.y}`, isArc: false })
    }
  }

  return (
    <div className="relative overflow-x-auto">
      <svg
        ref={svgRef}
        width={svgW}
        height={SVG_H}
        className="font-sans select-none"
        onClick={() => setTooltip(null)}
      >
        {/* Stage grid lines and labels */}
        {STAGE_NAMES.map((name, idx) => {
          const stageNum = idx + 1
          const y = getY(stageNum)
          return (
            <g key={stageNum}>
              <line x1={LABEL_W} y1={y} x2={svgW - PAD_RIGHT} y2={y} stroke="#F3F4F6" strokeWidth={1} />
              <text x={LABEL_W - 6} y={y + 4} textAnchor="end" fontSize={10} fill="#9CA3AF">
                {stageNum}. {name.slice(0, 3)}
              </text>
            </g>
          )
        })}

        {/* Connecting lines */}
        {paths.map((p, i) => (
          <path
            key={i}
            d={p.d}
            fill="none"
            stroke={p.isArc ? "#F59E0B" : "#D1D5DB"}
            strokeWidth={p.isArc ? 1.5 : 1}
            strokeDasharray={p.isArc ? "4 3" : undefined}
          />
        ))}

        {/* Dots */}
        {points.map((pt, i) => (
          <circle
            key={i}
            cx={pt.x}
            cy={pt.y}
            r={5}
            fill={pt.color.fill}
            stroke={pt.color.stroke}
            strokeWidth={1.5}
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation()
              setTooltip({ x: pt.x, y: pt.y, entry: pt.entry })
            }}
          />
        ))}

        {/* Tooltip */}
        {tooltip && (() => {
          const tipW = 180
          const tipH = 56
          const tx = Math.min(tooltip.x + 8, svgW - tipW - 4)
          const ty = Math.max(tooltip.y - tipH - 4, 4)
          const time = new Date(tooltip.entry.created_at).toLocaleString("zh-CN", {
            month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit"
          })
          return (
            <g>
              <rect x={tx} y={ty} width={tipW} height={tipH} rx={6} fill="white"
                stroke="#E5E7EB" strokeWidth={1} filter="drop-shadow(0 1px 3px rgba(0,0,0,0.12))" />
              <text x={tx + 8} y={ty + 16} fontSize={10} fill="#6B7280">{time} · 第{tooltip.entry.stage_number}步</text>
              <text x={tx + 8} y={ty + 34} fontSize={11} fill="#374151">
                {tooltip.entry.content.slice(0, 28)}{tooltip.entry.content.length > 28 ? "…" : ""}
              </text>
            </g>
          )
        })()}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 px-2">
        {[
          ["student_input", "你的想法"],
          ["ai_response", "AI 教练"],
          ["stage_submit", "阶段提交"],
          ["stage_revision", "修改回溯"],
          ["failure_record", "失败记录"],
        ].map(([type, label]) => {
          const c = DOT_COLORS[type] ?? { fill: "#F3F4F6", stroke: "#6B7280" }
          return (
            <div key={type} className="flex items-center gap-1">
              <svg width={10} height={10}><circle cx={5} cy={5} r={4} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} /></svg>
              <span className="text-[10px] text-[#6B7280]">{label}</span>
            </div>
          )
        })}
        <div className="flex items-center gap-1">
          <svg width={14} height={10}><line x1={0} y1={5} x2={14} y2={5} stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="4 3" /></svg>
          <span className="text-[10px] text-[#6B7280]">跨步跳转</span>
        </div>
      </div>
    </div>
  )
}
