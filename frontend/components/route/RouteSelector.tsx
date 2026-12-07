"use client"

export const ROUTES = [
  { key: "physical",      label: "实物发明",     emoji: "🔧", desc: "硬件装置、机械结构、材料改进" },
  { key: "ai_vision",     label: "AI 图像识别",  emoji: "👁", desc: "深度学习、计算机视觉、图像分类" },
  { key: "data_analysis", label: "数据分析",     emoji: "📊", desc: "统计分析、数据可视化、调研报告" },
  { key: "software",      label: "软件 / App",   emoji: "💻", desc: "Web应用、移动端、脚本自动化" },
  { key: "experiment",    label: "科学实验",     emoji: "🧪", desc: "对照实验、化学/生物/物理实验" },
]

interface RouteSelectorProps {
  selectedRoutes: string[]
  onToggle: (routeKey: string) => void
}

export function RouteSelector({ selectedRoutes, onToggle }: RouteSelectorProps) {
  return (
    <div className="mb-4">
      <label className="text-[12px] font-medium text-[#374151] mb-2 block">
        技术路线（可多选）
      </label>
      <div className="flex flex-wrap gap-2">
        {ROUTES.map((route) => {
          const selected = selectedRoutes.includes(route.key)
          return (
            <button
              key={route.key}
              onClick={() => onToggle(route.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-all ${
                selected
                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              }`}
              title={route.desc}
            >
              <span>{route.emoji}</span>
              {route.label}
              {selected && <span className="ml-0.5 text-[#1D4ED8]">✓</span>}
            </button>
          )
        })}
      </div>
      {selectedRoutes.length > 0 && (
        <p className="text-[11px] text-[#9CA3AF] mt-1.5">
          已选 {selectedRoutes.length} 条路线 · 可同时推进多条，最后再收敛
        </p>
      )}
    </div>
  )
}
