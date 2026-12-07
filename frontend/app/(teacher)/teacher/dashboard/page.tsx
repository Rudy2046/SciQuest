"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { api, type TeacherProjectSummary } from "@/lib/api"
import {
  IconLayoutKanban,
  IconUsers,
  IconUserCircle,
  IconLoader2,
} from "@tabler/icons-react"

const STAGE_STATUS_COLOR: Record<string, string> = {
  approved:    "#10B981",
  submitted:   "#1D4ED8",
  rejected:    "#F59E0B",
  in_progress: "#D1D5DB",
}

type FilterTab = "all" | "submitted" | "active" | "completed"

export default function TeacherDashboard() {
  const [projects, setProjects] = useState<TeacherProjectSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterTab>("all")

  useEffect(() => {
    api.teacher.projects()
      .then(setProjects)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = projects.filter(p => {
    if (filter === "submitted") return p.submitted_count > 0
    if (filter === "active") return p.status === "active"
    if (filter === "completed") return p.status === "completed"
    return true
  })

  const pendingCount = projects.filter(p => p.submitted_count > 0).length

  return (
    <div className="flex h-screen bg-[#F3F4F6]">
      {/* Sidebar */}
      <nav className="w-[220px] flex-shrink-0 bg-[#111827] flex flex-col py-4">
        <div className="px-4 pb-4 mb-3 border-b border-[#374151]">
          <span className="text-base font-semibold text-white">
            Sci<span className="text-[#60A5FA]">Quest</span>
          </span>
          <span className="text-[11px] text-[#6B7280] font-normal ml-1">教师端</span>
        </div>
        <div className="px-4 mb-1.5">
          <span className="text-[11px] text-[#6B7280] uppercase tracking-wide">管理</span>
        </div>
        <NavItem icon={<IconLayoutKanban size={15} />} label="班级看板" href="/teacher/dashboard" active />
        <NavItem icon={<IconUsers size={15} />} label="班级设置" href="/teacher/settings" />
        <div className="mt-auto px-4 pb-2">
          <NavItem icon={<IconUserCircle size={15} />} label="教师" href="/account" />
        </div>
      </nav>

      {/* Main */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-[18px] font-semibold text-[#111827]">班级看板</h1>
            <p className="text-[12px] text-[#6B7280] mt-0.5">所有项目进度一览</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {[
            { label: "项目总数", value: projects.length, color: "#1D4ED8" },
            { label: "待审批", value: pendingCount, color: "#EF4444" },
            { label: "进行中", value: projects.filter(p => p.status === "active").length, color: "#10B981" },
          ].map(stat => (
            <div key={stat.label} className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <div className="text-[24px] font-bold" style={{ color: stat.color }}>{stat.value}</div>
              <div className="text-[12px] text-[#6B7280]">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 mb-4 bg-white border border-[#E5E7EB] rounded-xl p-1 w-fit">
          {([["all", "全部"], ["submitted", "待审批"], ["active", "进行中"], ["completed", "已完成"]] as [FilterTab, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`text-[12px] px-3 py-1.5 rounded-lg transition-colors ${
                filter === key
                  ? "bg-[#1D4ED8] text-white font-medium"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              {label}
              {key === "submitted" && pendingCount > 0 && (
                <span className="ml-1 bg-[#EF4444] text-white text-[10px] px-1.5 py-0.5 rounded-full">{pendingCount}</span>
              )}
            </button>
          ))}
        </div>

        {/* Cards */}
        {loading ? (
          <div className="flex items-center gap-2 text-[13px] text-[#6B7280] py-8">
            <IconLoader2 size={16} className="animate-spin" />加载中…
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-[13px] text-[#9CA3AF] py-12">暂无项目</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filtered.map(project => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ProjectCard({ project }: { project: TeacherProjectSummary }) {
  const stalled = project.days_stalled
  const stalledColor = stalled >= 7 ? "#EF4444" : stalled >= 3 ? "#F59E0B" : null

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 hover:border-[#1D4ED8] transition-colors">
      {/* Title + badges */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="text-[14px] font-semibold text-[#111827] line-clamp-1 flex-1">
          {project.title ?? "未命名项目"}
        </h3>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {project.submitted_count > 0 && (
            <span className="text-[10px] font-semibold bg-[#FEE2E2] text-[#991B1B] px-2 py-0.5 rounded-full">
              待审批 {project.submitted_count}步
            </span>
          )}
          {stalledColor && (
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: stalled >= 7 ? "#FEE2E2" : "#FEF3C7", color: stalledColor }}
            >
              停滞{stalled}天
            </span>
          )}
        </div>
      </div>

      {/* Members */}
      <div className="flex flex-wrap gap-1 mb-3">
        {project.members.map((m, i) => (
          <span key={i} className="text-[11px] text-[#374151]">
            {m.name}
            {m.original_class && (
              <span className="text-[#9CA3AF] ml-0.5">[{m.original_class}]</span>
            )}
          </span>
        ))}
      </div>

      {/* 7-step dots */}
      <div className="flex items-center gap-1 mb-3">
        {project.stages.map(stage => (
          <div key={stage.stage_number} className="flex flex-col items-center gap-0.5">
            <div
              className="w-4 h-4 rounded-full flex-shrink-0"
              style={{ background: STAGE_STATUS_COLOR[stage.status] ?? "#D1D5DB" }}
              title={`第${stage.stage_number}步 ${stage.stage_name}: ${stage.status}`}
            />
            {stage.revision_count > 1 && (
              <span className="text-[8px] text-[#9CA3AF]">v{stage.revision_count}</span>
            )}
          </div>
        ))}
        {/* Fill empty dots if stages < 7 */}
        {Array.from({ length: Math.max(0, 7 - project.stages.length) }).map((_, i) => (
          <div key={`empty-${i}`} className="w-4 h-4 rounded-full bg-[#F3F4F6]" />
        ))}
      </div>

      {/* Last AI snippet */}
      {project.last_ai_snippet && (
        <p className="text-[11px] text-[#9CA3AF] italic mb-3 line-clamp-1">
          AI: &ldquo;{project.last_ai_snippet}&rdquo;
        </p>
      )}

      {/* Footer */}
      <Link
        href={`/teacher/project/${project.id}`}
        className="text-[12px] text-[#1D4ED8] hover:text-[#1E40AF] font-medium"
      >
        查看详情 →
      </Link>
    </div>
  )
}

function NavItem({
  icon,
  label,
  href,
  active = false,
}: {
  icon: React.ReactNode
  label: string
  href?: string
  active?: boolean
}) {
  const cls = `flex items-center gap-2 px-4 py-[7px] text-[13px] cursor-pointer ${
    active
      ? "bg-[#1E3A5F] text-[#60A5FA] font-medium border-r-2 border-[#3B82F6]"
      : "text-[#9CA3AF] hover:bg-[#1F2937] hover:text-white"
  }`
  if (href) return <Link href={href} className={cls}>{icon}<span>{label}</span></Link>
  return <div className={cls}>{icon}<span>{label}</span></div>
}
