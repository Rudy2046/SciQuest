"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { IconFlask, IconBook, IconChartRadar, IconTrophy, IconHistory, IconUserCircle, IconLoader2 } from "@tabler/icons-react"
import { api } from "@/lib/api"

interface Badge {
  key: string
  name: string
  description: string
  earned: boolean
  progress: string
}

const BADGE_EMOJIS: Record<string, string> = {
  first_project: "🚀",
  seven_steps: "🏔️",
  persistent: "✨",
  versatile: "🎯",
  excellent: "⭐",
  prolific: "🏆",
}

export default function BadgesPage() {
  const router = useRouter()
  const [badges, setBadges] = useState<Badge[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.badges.me()
      .then(setBadges)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="flex h-screen bg-[#F3F4F6]">
      {/* Sidebar */}
      <nav className="w-[220px] flex-shrink-0 bg-white border-r border-[#E5E7EB] flex flex-col py-4">
        <div className="px-4 pb-4 mb-3 border-b border-[#E5E7EB]">
          <span className="text-base font-semibold text-[#111827]">
            Sci<span className="text-[#1D4ED8]">Quest</span>
          </span>
        </div>
        <div className="px-4 mb-1.5">
          <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide">学习</span>
        </div>
        <NavItem icon={<IconFlask size={15} />} label="我的项目" onClick={() => router.push("/student/dashboard")} />
        <NavItem icon={<IconBook size={15} />} label="项目库" onClick={() => router.push("/student/library")} />
        <NavItem icon={<IconChartRadar size={15} />} label="能力档案" onClick={() => router.push("/student/profile")} />
        <div className="h-3" />
        <div className="px-4 mb-1.5">
          <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide">成长</span>
        </div>
        <NavItem icon={<IconTrophy size={15} />} label="成就徽章" active />
        <NavItem icon={<IconHistory size={15} />} label="迭代记录" />
        <div className="mt-auto px-4 pb-2">
          <NavItem icon={<IconUserCircle size={15} />} label="我的账号" />
        </div>
      </nav>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 py-3 bg-white border-b border-[#E5E7EB] flex items-center">
          <span className="text-sm font-medium text-[#111827]">成就徽章</span>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-48 text-[#9CA3AF] text-sm gap-2">
              <IconLoader2 size={16} className="animate-spin" /> 加载中…
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {badges.map((b) => {
                const emoji = BADGE_EMOJIS[b.key] ?? "🎖️"
                return (
                  <div
                    key={b.key}
                    className={`rounded-xl p-5 flex flex-col items-center text-center ${
                      b.earned
                        ? "bg-white ring-1 ring-[#1E40AF]/20"
                        : "bg-[#F9FAFB]"
                    }`}
                  >
                    <div
                      className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl mb-3 ${
                        b.earned ? "bg-[#1E40AF]" : "bg-[#E5E7EB]"
                      }`}
                    >
                      <span className={b.earned ? "" : "opacity-40"}>{emoji}</span>
                    </div>
                    <p className={`text-[14px] font-semibold ${b.earned ? "text-[#111827]" : "text-[#9CA3AF]"}`}>
                      {b.name}
                    </p>
                    <p className="text-[12px] text-[#6B7280] mt-1">{b.description}</p>
                    {b.earned ? (
                      <p className="text-[11px] text-[#10B981] mt-2 font-medium">已获得</p>
                    ) : (
                      <p className="text-[11px] text-[#9CA3AF] mt-2">{b.progress}</p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function NavItem({ icon, label, active = false, onClick }: { icon: React.ReactNode; label: string; active?: boolean; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-[7px] text-[13px] cursor-pointer ${
        active
          ? "bg-[#EFF6FF] text-[#1D4ED8] font-medium border-r-2 border-[#1D4ED8]"
          : "text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827]"
      }`}
    >
      {icon}
      {label}
    </div>
  )
}
