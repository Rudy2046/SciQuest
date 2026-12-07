"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { IconFlask, IconBook, IconChartRadar, IconTrophy, IconHistory, IconUserCircle, IconPlus, IconLoader2 } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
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

export default function StudentDashboard() {
  const router = useRouter()
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState("")

  const [joinDialogOpen, setJoinDialogOpen] = useState(false)
  const [joinCode, setJoinCode] = useState("")
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState("")

  useEffect(() => {
    api.projects.list()
      .then((data) => setProjects(data.projects))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim()) return
    setCreating(true)
    setCreateError("")
    try {
      const project = await api.projects.create(newTitle.trim())
      router.push(`/student/project/${project.id}`)
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "创建失败")
      setCreating(false)
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    if (!joinCode.trim()) return
    setJoining(true)
    setJoinError("")
    try {
      const result = await api.projects.join(joinCode.trim())
      router.push(`/student/project/${result.project_id}`)
    } catch (err: unknown) {
      setJoinError(err instanceof Error ? err.message : "加入失败")
      setJoining(false)
    }
  }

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
        <NavItem icon={<IconFlask size={15} />} label="我的项目" active />
        <NavItem icon={<IconBook size={15} />} label="项目库" onClick={() => router.push("/student/library")} />
        <NavItem icon={<IconChartRadar size={15} />} label="能力档案" onClick={() => router.push("/student/profile")} />
        <div className="h-3" />
        <div className="px-4 mb-1.5">
          <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide">成长</span>
        </div>
        <NavItem icon={<IconTrophy size={15} />} label="成就徽章" onClick={() => router.push("/student/badges")} />
        <NavItem icon={<IconHistory size={15} />} label="迭代记录" onClick={() => router.push("/student/history")} />
        <div className="mt-auto px-4 pb-2">
          <NavItem icon={<IconUserCircle size={15} />} label="我的账号" onClick={() => router.push("/account")} />
        </div>
      </nav>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-6 py-3 bg-white border-b border-[#E5E7EB] flex items-center justify-between">
          <span className="text-sm font-medium text-[#111827]">我的项目</span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-8 px-3 border-[#D1D5DB]"
              onClick={() => setJoinDialogOpen(true)}
            >
              加入项目
            </Button>
            <Button
              size="sm"
              className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs h-8 px-3"
              onClick={() => setDialogOpen(true)}
            >
              <IconPlus size={13} className="mr-1" /> 创建项目
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-48 text-[#9CA3AF] text-sm gap-2">
              <IconLoader2 size={16} className="animate-spin" /> 加载中…
            </div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
              <div className="w-14 h-14 rounded-full bg-[#EFF6FF] flex items-center justify-center">
                <IconFlask size={24} className="text-[#1D4ED8]" />
              </div>
              <div className="text-center">
                <p className="text-[#111827] font-medium text-sm">还没有科创项目</p>
                <p className="text-[#9CA3AF] text-xs mt-1">点击「创建项目」开始你的科创之旅</p>
              </div>
              <Button
                className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs h-8 px-4"
                onClick={() => setDialogOpen(true)}
              >
                <IconPlus size={13} className="mr-1" /> 创建我的第一个项目
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => {
                const statusInfo = STATUS_LABELS[p.status] ?? STATUS_LABELS.active
                return (
                  <div
                    key={p.id}
                    className="bg-white border border-[#E5E7EB] rounded-xl p-4 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all duration-150"
                    onClick={() => router.push(`/student/project/${p.id}`)}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="text-[14px] font-semibold text-[#111827] line-clamp-2 flex-1">
                        {p.title ?? "（未命名项目）"}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full ${statusInfo.className}`}>
                        {statusInfo.label}
                      </span>
                      <span className="text-[11px] text-[#9CA3AF]">
                        第 {p.current_stage} 步 · {STAGE_NAMES[p.current_stage]}
                      </span>
                    </div>
                    <div className="flex gap-1">
                      {Array.from({ length: 7 }, (_, i) => (
                        <div
                          key={i}
                          className={`flex-1 h-1 rounded-full ${
                            i + 1 < p.current_stage
                              ? "bg-[#10B981]"
                              : i + 1 === p.current_stage
                              ? "bg-[#1D4ED8]"
                              : "bg-[#E5E7EB]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create project dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">创建科创项目</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate}>
            <div className="space-y-3 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="project-title" className="text-sm text-[#374151]">项目名称</Label>
                <Input
                  id="project-title"
                  placeholder="例如：校园噪音对植物生长的影响"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="border-[#D1D5DB]"
                  autoFocus
                />
              </div>
              {createError && <p className="text-xs text-[#EF4444]">{createError}</p>}
            </div>
            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="text-sm"
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={creating || !newTitle.trim()}
                className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm"
              >
                {creating ? "创建中…" : "开始科创"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Join project dialog */}
      <Dialog open={joinDialogOpen} onOpenChange={(open) => { setJoinDialogOpen(open); if (!open) { setJoinCode(""); setJoinError("") } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">加入科创项目</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleJoin}>
            <div className="space-y-3 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="join-code" className="text-sm text-[#374151]">邀请码</Label>
                <Input
                  id="join-code"
                  placeholder="输入 6 位邀请码"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="border-[#D1D5DB] font-mono tracking-widest uppercase"
                  maxLength={6}
                  autoFocus
                />
              </div>
              {joinError && <p className="text-xs text-[#EF4444]">{joinError}</p>}
            </div>
            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setJoinDialogOpen(false)}
                className="text-sm"
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={joining || !joinCode.trim()}
                className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm"
              >
                {joining ? "加入中…" : "加入项目"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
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
