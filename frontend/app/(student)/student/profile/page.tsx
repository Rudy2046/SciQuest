"use client"
import { useEffect, useState } from "react"
import { api } from "@/lib/api"
import RadarChart from "@/components/RadarChart"

interface AbilityData {
  hands_on: number; logical: number; research: number
  collaboration: number; resilience: number; presentation: number
  project_count: number; revision_count: number
}

const ZERO_ABILITY: AbilityData = {
  hands_on: 0, logical: 0, research: 0,
  collaboration: 0, resilience: 0, presentation: 0,
  project_count: 0, revision_count: 0,
}

const DIM_LABELS: [keyof AbilityData, string][] = [
  ["logical", "逻辑思维"],
  ["research", "研究能力"],
  ["hands_on", "动手实践"],
  ["collaboration", "协作能力"],
  ["resilience", "抗挫力"],
  ["presentation", "表达能力"],
]

const TIMELINE_DIMS: [keyof AbilityData, string][] = [
  ["logical", "逻辑"],
  ["research", "研究"],
  ["hands_on", "动手"],
  ["collaboration", "协作"],
  ["resilience", "抗挫"],
  ["presentation", "表达"],
]

function formatDateTime(iso: string | null): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (isNaN(d.getTime())) return "—"
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return `${y}-${m}-${day} ${hh}:${mm}`
}

export default function StudentProfilePage() {
  const [ability, setAbility] = useState<AbilityData>(ZERO_ABILITY)
  const [user, setUser] = useState<{ name: string; username: string; email: string | null; role: string; school: string | null; grade: string | null; profile_public: boolean } | null>(null)
  const [history, setHistory] = useState<Awaited<ReturnType<typeof api.ability.history>>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const [abilityData, meData, historyData] = await Promise.all([
          api.ability.me(),
          api.auth.me(),
          api.ability.history().catch(() => []),
        ])
        setAbility(abilityData)
        setUser(meData)
        setHistory(historyData)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) return <div className="p-8 text-[#6B7280]">加载中...</div>

  // Scores are 0-100 averages, so the axis is a fixed 100.
  const maxScore = 100

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl p-6 mb-6 border border-[#E5E7EB]">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#1E40AF] flex items-center justify-center text-white text-2xl font-bold">
              {user?.name?.[0] ?? "?"}
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#111827]">{user?.name ?? "—"}</h1>
              <p className="text-[13px] text-[#6B7280]">
                {[user?.school, user?.grade].filter(Boolean).join(" · ") || user?.username || ""}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-6">
          {/* Radar chart */}
          <div className="bg-white rounded-xl p-6 border border-[#E5E7EB] flex flex-col items-center">
            <h2 className="text-[14px] font-semibold text-[#111827] mb-4">能力雷达图</h2>
            <RadarChart scores={ability} size={220} maxScore={maxScore} />
          </div>

          {/* Dimension scores */}
          <div className="bg-white rounded-xl p-6 border border-[#E5E7EB]">
            <h2 className="text-[14px] font-semibold text-[#111827] mb-4">维度得分</h2>
            <div className="space-y-3">
              {DIM_LABELS.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-[13px] text-[#374151]">{label}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3B82F6] rounded-full"
                        style={{ width: `${Math.min((ability[key] / maxScore) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-[12px] text-[#6B7280] w-8 text-right">{ability[key]}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-[#E5E7EB] grid grid-cols-2 gap-2">
              <div className="text-center">
                <p className="text-2xl font-bold text-[#1E40AF]">{ability.project_count}</p>
                <p className="text-[11px] text-[#6B7280]">完成项目</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-[#0D9488]">{ability.revision_count}</p>
                <p className="text-[11px] text-[#6B7280]">总迭代次数</p>
              </div>
            </div>
          </div>
        </div>

        {/* Growth timeline */}
        <div className="bg-white rounded-xl p-6 border border-[#E5E7EB] mb-6">
          <h2 className="text-[14px] font-semibold text-[#111827] mb-4">成长轨迹</h2>
          {history.length === 0 ? (
            <p className="text-[13px] text-[#9CA3AF]">
              还没有成长记录 —— 完成项目步骤、老师审批后，你的能力变化会记录在这里。
            </p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              <div className="border-l border-[#E5E7EB] ml-1.5">
                {[...history].reverse().map((h, i) => (
                  <div key={i} className="relative pl-5 pb-5 last:pb-0">
                    <div className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-[#3B82F6] border-2 border-white" />
                    <div className="text-[11px] text-[#9CA3AF]">{formatDateTime(h.recorded_at)}</div>
                    <div className="text-[13px] font-medium text-[#374151] mb-1.5">
                      {h.trigger_stage != null ? `完成第 ${h.trigger_stage} 步评分` : "能力更新"}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {TIMELINE_DIMS.map(([key, label]) => (
                        <span key={key} className="text-[11px] bg-[#F3F4F6] text-[#374151] rounded px-1.5 py-0.5">
                          {label} {h[key]}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Visibility status */}
        <div className="bg-white rounded-xl p-4 border border-[#E5E7EB] text-[13px] text-[#6B7280]">
          {user?.profile_public
            ? <>✅ 老师已开启公开分享 · 分享链接：<a href={`/profile/${encodeURIComponent(user.name)}`} className="text-[#1E40AF] hover:underline">/profile/{user.name}</a></>
            : "🔒 当前仅自己可见，老师可在设置中开启公开分享"
          }
        </div>
      </div>
    </div>
  )
}
