"use client"

import { useEffect, useState, use } from "react"
import { notFound } from "next/navigation"
import { api } from "@/lib/api"
import RadarChart from "@/components/RadarChart"

type ProfileData = Awaited<ReturnType<typeof api.profile.get>>

const DIM_LABELS: [keyof ProfileData["ability"], string][] = [
  ["logical", "逻辑思维"],
  ["research", "研究能力"],
  ["hands_on", "动手实践"],
  ["collaboration", "协作能力"],
  ["resilience", "抗挫力"],
  ["presentation", "表达能力"],
]

export default function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params)
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [notFound404, setNotFound404] = useState(false)

  useEffect(() => {
    api.profile.get(decodeURIComponent(username))
      .then(setProfile)
      .catch(() => setNotFound404(true))
  }, [username])

  if (notFound404) {
    notFound()
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <p className="text-[#6B7280] text-sm">加载中…</p>
      </div>
    )
  }

  const ability = profile.ability
  // Scores are 0-100 averages, so the axis is a fixed 100.
  const maxScore = 100

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-8">
      <div className="max-w-3xl mx-auto">
        {/* Badge */}
        <div className="flex justify-center mb-6">
          <span className="px-4 py-1 bg-[#1E40AF] text-white text-[12px] rounded-full font-medium">
            由 SciQuest 科创平台认证
          </span>
        </div>

        {/* Header */}
        <div className="bg-white rounded-xl p-6 mb-6 border border-[#E5E7EB]">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#1E40AF] flex items-center justify-center text-white text-2xl font-bold">
              {profile.username[0]}
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#111827]">{profile.username}</h1>
              <p className="text-[13px] text-[#6B7280]">
                {[profile.school, profile.grade].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl p-6 border border-[#E5E7EB] flex flex-col items-center">
            <h2 className="text-[14px] font-semibold text-[#111827] mb-4">能力雷达图</h2>
            <RadarChart scores={ability} size={220} maxScore={maxScore} />
          </div>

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
                    <span className="text-[12px] text-[#6B7280] w-8 text-right">
                      {ability[key]}
                    </span>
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

        {/* Completed projects */}
        {profile.projects.length > 0 && (
          <div className="bg-white rounded-xl p-6 border border-[#E5E7EB]">
            <h2 className="text-[14px] font-semibold text-[#111827] mb-4">完成的项目</h2>
            <div className="space-y-2">
              {profile.projects.map((p) => (
                <div key={p.id} className="text-[13px] text-[#374151] py-2 border-b border-[#F3F4F6] last:border-0">
                  {p.title ?? "未命名项目"}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
