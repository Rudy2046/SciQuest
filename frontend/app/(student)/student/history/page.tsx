"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { IconFlask, IconBook, IconChartRadar, IconTrophy, IconHistory, IconUserCircle, IconLoader2 } from "@tabler/icons-react"
import { api, type ProjectSummary } from "@/lib/api"

const STAGE_NAMES: Record<number, string> = {
  1: "问题发现", 2: "深入理解", 3: "探索方案",
  4: "方案设计", 5: "动手实践", 6: "测试评估", 7: "展示交流",
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  active:     { label: "进行中", className: "bg-[#FEF3C7] text-[#92400E]" },
  reviewing:  { label: "审核中", className: "bg-[#DBEAFE] text-[#1E40AF]" },
  completed:  { label: "已完成", className: "bg-[#D1FAE5] text-[#065F46]" },
  archived:   { label: "已归档", className: "bg-[#F3F4F6] text-[#6B7280]" },
}

export default function StudentHistoryPage() {
  const router = useRouter()
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.projects.list()
      .then((data) => setProjects(data.projects))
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
        <NavItem icon={<IconTrophy size={15} />} label="成就徽章" onClick={() => router.push("/student/badges")} />
        <NavItem icon={<IconHistory size={15} />} label="迭代记录" active />
        <div className="mt-auto px-4 pb-2">
          <NavItem icon={<IconUserCircle size={15} />} label="我的账号" onClick={() => router.push("/account")} />
        </div>
      </nav>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 py-3 bg-white border-b border-[#E5E7EB]">
          <span className="text-sm font-medium text-[#111827]">迭代记录</span>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-5">
            <h1 className="text-xl font-bold text-[#111827]">迭代记录</h1>
            <p className="text-sm text-[#6B7280] mt-1">查看各项目的迭代与修改历史</p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-48 text-[#9CA3AF] text-sm gap-2">
              <IconLoader2 size={16} className="animate-spin" /> 加载中…
            </div>
          ) : projects.length === 0 ? (
            <div className="text-sm text-[#9CA3AF] py-12 text-center">
              还没有项目 —— 创建项目后，这里会显示每个项目的迭代记录。
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => {
                const statusInfo = STATUS_LABELS[p.status] ?? STATUS_LABELS.active
                return (
                  <div
                    key={p.id}
                    className="bg-white border border-[#E5E7EB] rounded-xl p-4 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all duration-150"
                    onClick={() => router.push(`/student/project/${p.id}/history`)}
                  >
                    <h3 className="text-[14px] font-semibold text-[#111827] line-clamp-2 mb-3">
                      {p.title ?? "（未命名项目）"}
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full ${statusInfo.className}`}>
                        {statusInfo.label}
                      </span>
                      <span className="text-[11px] text-[#9CA3AF]">
                        第 {p.current_stage} 步 · {STAGE_NAMES[p.current_stage]}
                      </span>
                    </div>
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
