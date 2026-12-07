"use client"

import { useState, useEffect, use } from "react"
import { useRouter } from "next/navigation"
import {
  IconFlask, IconBook, IconChartRadar, IconTrophy, IconHistory, IconUserCircle,
  IconCheck, IconDeviceFloppy, IconCopy,
} from "@tabler/icons-react"
import { api, type ProjectDetail, type StageData } from "@/lib/api"
import Link from "next/link"
import RadarChart from "@/components/RadarChart"
import { StageChat } from "@/components/chat/StageChat"
import { Timeline } from "@/components/timeline/Timeline"
import { FileAttachments } from "@/components/files/FileAttachments"
import { RouteSelector, ROUTES } from "@/components/route/RouteSelector"

const STAGE_NAMES: Record<number, string> = {
  1: "问题发现", 2: "深入理解", 3: "探索方案",
  4: "方案设计", 5: "动手实践", 6: "测试评估", 7: "展示交流",
}

const STAGE_DESC: Record<number, string> = {
  1: "描述你观察到的现象：发生了什么？影响了谁？有多严重？",
  2: "深入分析：为什么会出现这个问题？理想中的状态应该是什么？",
  3: "头脑风暴：你想到了哪些可能的解决方案？",
  4: "方案设计：你选定的方案是什么？如何实现？",
  5: "动手实践：记录你的实验过程、遇到的问题和解决方法。",
  6: "测试评估：用数据验证你的方案，记录测试结果。",
  7: "展示交流：整理你的成果，准备展板和路演材料。",
}

const STAGE_TIPS: Record<number, string> = {
  1: "先观察，再描述。一个好问题比十个好答案更重要。",
  2: "深入理解问题根源，比急着找解决方案更有价值。",
  3: "先发散，后收敛。想得越多，选择越多。",
  4: "选定方案后，把它拆得足够细，才能真正动手。",
  5: "实践中的失败是宝贵的数据，如实记录下来。",
  6: "用事实说话，不要猜测——数据比感觉更有说服力。",
  7: "能用简单的话讲清楚，才说明你真的懂了。",
}

function extractSelectedRoutes(c: Record<string, unknown>): string[] {
  const routes = c.selected_routes
  return Array.isArray(routes) ? (routes as string[]) : []
}

function contentToState(c: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(c)
      .filter(([k]) => k !== "selected_routes" && k !== "routes")
      .map(([k, v]) => [k, String(v ?? "")])
  )
}

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const router = useRouter()
  const [project, setProject] = useState<ProjectDetail | null>(null)
  const [activeStage, setActiveStage] = useState(1)
  const [stageData, setStageData] = useState<StageData | null>(null)
  const [content, setContent] = useState<Record<string, string>>({})
  const [selectedRoutes, setSelectedRoutes] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [saveMsg, setSaveMsg] = useState("")
  const [rightTab, setRightTab] = useState<"chat" | "timeline">("chat")
  const [accessHint, setAccessHint] = useState<string | null>(null)
  const [pendingStage, setPendingStage] = useState<number | null>(null)
  const [ability, setAbility] = useState<{
    hands_on: number; logical: number; research: number;
    collaboration: number; resilience: number; presentation: number;
    project_count: number; revision_count: number;
  } | null>(null)

  useEffect(() => {
    api.projects.get(projectId).then((p) => {
      setProject(p)
      setActiveStage(p.current_stage)
    }).catch(() => router.push("/student/dashboard"))
    api.ability.me().then(setAbility).catch(() => {})
  }, [projectId, router])

  useEffect(() => {
    if (!projectId) return
    api.stages.get(projectId, activeStage).then((s) => {
      setStageData(s)
      setSelectedRoutes(extractSelectedRoutes(s.content))
      setContent(contentToState(s.content))
    }).catch(console.error)
  }, [projectId, activeStage])

  async function handleStageClick(num: number) {
    if (num === activeStage) return
    try {
      const s = await api.stages.get(projectId, num)
      if (s.access?.allowed === false) {
        alert(s.access.hint ?? "无法访问此步骤")
        return
      }
      if (s.access?.hint) {
        setPendingStage(num)
        setStageData(s)
        setSelectedRoutes(extractSelectedRoutes(s.content))
        setContent(contentToState(s.content))
        setAccessHint(s.access.hint)
        return
      }
      setActiveStage(num)
      setStageData(s)
      setSelectedRoutes(extractSelectedRoutes(s.content))
      setContent(contentToState(s.content))
    } catch (e) {
      console.error(e)
    }
  }

  async function handleRouteToggle(routeKey: string) {
    const next = selectedRoutes.includes(routeKey)
      ? selectedRoutes.filter((k) => k !== routeKey)
      : [...selectedRoutes, routeKey]
    setSelectedRoutes(next)
    // Optimistically update stageData so saves don't wipe the routes object
    setStageData((prev) => {
      if (!prev) return prev
      const existingRoutes = (prev.content.routes as Record<string, unknown>) ?? {}
      const newRoutes: Record<string, unknown> = {}
      for (const k of next) {
        newRoutes[k] = existingRoutes[k] ?? { status: "in_progress", notes: "" }
      }
      return { ...prev, content: { ...prev.content, selected_routes: next, routes: newRoutes } }
    })
    try {
      await fetch(`/api/projects/${projectId}/stages/${activeStage}/routes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected_routes: next }),
      })
    } catch (e) {
      console.error(e)
    }
  }

  async function handleSave() {
    if (!stageData) return
    setSaving(true)
    setSaveMsg("")
    try {
      const saveContent: Record<string, unknown> = { ...content }
      if ([4, 5, 6].includes(activeStage)) {
        saveContent.selected_routes = selectedRoutes
        const routes = stageData.content.routes
        if (routes) saveContent.routes = routes
      }
      await api.stages.updateContent(projectId, activeStage, saveContent)
      setStageData(await api.stages.get(projectId, activeStage))
      setSaveMsg("已保存")
      setTimeout(() => setSaveMsg(""), 2000)
    } catch (err: unknown) {
      setSaveMsg(err instanceof Error ? err.message : "保存失败")
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit() {
    if (!stageData) return
    const hasContent = Object.values(content).some(v => String(v ?? "").trim() !== "")
    if (!hasContent) { setSaveMsg("先填写内容再提交"); return }
    setSubmitting(true)
    setSaveMsg("")
    try {
      // Save first so what gets submitted is what's on screen.
      const saveContent: Record<string, unknown> = { ...content }
      if ([4, 5, 6].includes(activeStage)) {
        saveContent.selected_routes = selectedRoutes
        const routes = stageData.content.routes
        if (routes) saveContent.routes = routes
      }
      await api.stages.updateContent(projectId, activeStage, saveContent)
      await api.stages.submit(projectId, activeStage)
      const [s, p] = await Promise.all([api.stages.get(projectId, activeStage), api.projects.get(projectId)])
      setStageData(s)
      setProject(p)
      setSaveMsg("已提交")
      setTimeout(() => setSaveMsg(""), 2000)
    } catch (err: unknown) {
      setSaveMsg(err instanceof Error ? err.message : "提交失败")
    } finally {
      setSubmitting(false)
    }
  }

  if (!project) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F3F4F6] text-[#9CA3AF] text-sm">
        加载中…
      </div>
    )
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
        <NavItem icon={<IconFlask size={15} />} label="我的项目" active onClick={() => router.push("/student/dashboard")} />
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
        {/* Topbar */}
        <div className="px-6 py-2.5 bg-white border-b border-[#E5E7EB] flex items-center">
          <span className="text-[12px] text-[#9CA3AF]">
            我的项目 / <span className="text-[#111827] font-medium">{project.title ?? "（未命名）"}</span>
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 flex gap-5">
          {/* Left column */}
          <div className="flex-1 min-w-0 flex flex-col gap-4">
            {/* Project header */}
            <div>
              <h1 className="text-[20px] font-semibold text-[#111827]">{project.title ?? "（未命名项目）"}</h1>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E]">进行中</span>
                <span className="text-[12px] text-[#9CA3AF]">第 {activeStage} 步 · {STAGE_NAMES[activeStage]}</span>
              </div>
            </div>

            {/* Seven-step progress bar */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <div className="text-[12px] text-[#9CA3AF] mb-3">七步进度 — 第 {activeStage} 步 / 共 7 步</div>
              <div className="flex items-center">
                {Array.from({ length: 7 }, (_, i) => {
                  const num = i + 1
                  const status = project.stage_statuses?.[String(num)]
                  const isApproved = status === "approved"
                  const isDone = isApproved || status === "submitted"
                  const isActive = num === activeStage
                  return (
                    <div key={num} className="flex items-center flex-1">
                      <div className="flex flex-col items-center gap-1 cursor-pointer" onClick={() => handleStageClick(num)}>
                        <div
                          title={isApproved ? "老师已通过" : isDone ? "已提交" : undefined}
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-medium transition-all ${
                            isActive
                              ? "bg-[#1D4ED8] text-white shadow-[0_0_0_4px_#DBEAFE]"
                              : isApproved
                              ? "bg-[#D1FAE5] text-[#065F46]"
                              : isDone
                              ? "bg-[#DBEAFE] text-[#1D4ED8]"
                              : "bg-[#F3F4F6] text-[#9CA3AF] border border-[#D1D5DB]"
                          }`}
                        >
                          {isDone ? <IconCheck size={12} /> : num}
                        </div>
                        <span
                          className={`text-[10px] text-center ${
                            isActive ? "text-[#1D4ED8] font-semibold" : isApproved ? "text-[#059669]" : isDone ? "text-[#1D4ED8]" : "text-[#9CA3AF]"
                          }`}
                        >
                          {STAGE_NAMES[num]}
                        </span>
                      </div>
                      {num < 7 && (
                        <div className={`flex-1 h-0.5 mb-[18px] ${isApproved ? "bg-[#6EE7B7]" : isDone ? "bg-[#BFDBFE]" : "bg-[#E5E7EB]"}`} />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Current stage card */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="bg-[#1D4ED8] text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                  第 {activeStage} 步
                </span>
                <span className="text-[15px] font-semibold text-[#111827]">{STAGE_NAMES[activeStage]}</span>
              </div>
              <p className="text-[13px] text-[#6B7280] leading-relaxed mb-3">{STAGE_DESC[activeStage]}</p>

              {/* Stage tip */}
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-3 py-2 text-[12px] text-[#1E40AF] mb-3">
                {STAGE_TIPS[activeStage]}
              </div>

              {/* Stage 1 content fields */}
              {activeStage === 1 && (
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">现象描述</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      placeholder="你观察到了什么现象？在什么场景下发生的？"
                      value={content.phenomenon ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, phenomenon: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[12px] font-medium text-[#374151] block mb-1">受影响群体</label>
                      <input
                        className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] outline-none focus:border-[#1D4ED8]"
                        placeholder="谁受到了影响？"
                        value={content.affected_group ?? ""}
                        onChange={(e) => setContent((c) => ({ ...c, affected_group: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#374151] block mb-1">严重程度</label>
                      <select
                        className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] outline-none focus:border-[#1D4ED8]"
                        value={content.severity ?? ""}
                        onChange={(e) => setContent((c) => ({ ...c, severity: e.target.value }))}
                      >
                        <option value="">请选择</option>
                        <option value="高">高</option>
                        <option value="中">中</option>
                        <option value="低">低</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">一句话总结</label>
                    <input
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] outline-none focus:border-[#1D4ED8]"
                      placeholder="用一句话描述这个问题"
                      value={content.summary ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, summary: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              {/* Stage 2 content fields */}
              {activeStage === 2 && (
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">根本原因分析</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      placeholder="为什么会发生这个问题？更深层的原因是什么？"
                      value={content.root_cause ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, root_cause: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">理想状态</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={2}
                      placeholder="如果问题解决了，理想的状态是什么样的？"
                      value={content.ideal_state ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, ideal_state: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              {/* Stage 3: 探索方案 */}
              {activeStage === 3 && (
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">你想到了哪些解决方案？（每行一个思路）</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={5}
                      placeholder={"方案A：...\n方案B：...\n方案C：..."}
                      value={content.ideas ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, ideas: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">这些方案中最有创新性的点是什么？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.innovation_point ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, innovation_point: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">你面临的主要限制是什么？（材料/时间/技术）</label>
                    <input
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] outline-none focus:border-[#1D4ED8]"
                      value={content.constraints ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, constraints: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              {/* Stage 4: 方案设计 */}
              {activeStage === 4 && (
                <div className="flex flex-col gap-3">
                  <RouteSelector selectedRoutes={selectedRoutes} onToggle={handleRouteToggle} />
                  {selectedRoutes.length > 0 && (
                    <div className="flex flex-col gap-3">
                      {selectedRoutes.map((routeKey) => {
                        const route = ROUTES.find((r) => r.key === routeKey)!
                        const notesKey = `route_notes_${routeKey}`
                        return (
                          <div key={routeKey} className="border border-[#DBEAFE] rounded-xl p-3 bg-[#F8FAFF]">
                            <label className="text-[12px] font-semibold text-[#1D4ED8] mb-1 block">
                              {route.emoji} {route.label} 路线记录
                            </label>
                            <textarea
                              rows={3}
                              className="w-full text-[13px] border border-[#E5E7EB] rounded-lg p-2.5 focus:ring-1 focus:ring-[#1D4ED8] focus:border-[#1D4ED8] outline-none resize-none leading-relaxed"
                              placeholder={`记录「${route.label}」路线的进展、问题、思路…`}
                              value={content[notesKey] ?? ""}
                              onChange={(e) => setContent((prev) => ({ ...prev, [notesKey]: e.target.value }))}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">你选择了哪个方案？为什么选它？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.selected_idea ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, selected_idea: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">需要哪些材料或工具？（每行一项）</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={4}
                      placeholder={"1. ...\n2. ...\n3. ..."}
                      value={content.materials ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, materials: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">实施步骤是什么？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={4}
                      placeholder={"第1步：...\n第2步：..."}
                      value={content.steps ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, steps: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              {/* Stage 5: 动手实践 */}
              {activeStage === 5 && (
                <div className="flex flex-col gap-3">
                  <RouteSelector selectedRoutes={selectedRoutes} onToggle={handleRouteToggle} />
                  {selectedRoutes.length > 0 && (
                    <div className="flex flex-col gap-3">
                      {selectedRoutes.map((routeKey) => {
                        const route = ROUTES.find((r) => r.key === routeKey)!
                        const notesKey = `route_notes_${routeKey}`
                        return (
                          <div key={routeKey} className="border border-[#DBEAFE] rounded-xl p-3 bg-[#F8FAFF]">
                            <label className="text-[12px] font-semibold text-[#1D4ED8] mb-1 block">
                              {route.emoji} {route.label} 路线记录
                            </label>
                            <textarea
                              rows={3}
                              className="w-full text-[13px] border border-[#E5E7EB] rounded-lg p-2.5 focus:ring-1 focus:ring-[#1D4ED8] focus:border-[#1D4ED8] outline-none resize-none leading-relaxed"
                              placeholder={`记录「${route.label}」路线的进展、问题、思路…`}
                              value={content[notesKey] ?? ""}
                              onChange={(e) => setContent((prev) => ({ ...prev, [notesKey]: e.target.value }))}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">实践日志：做了什么？遇到了什么问题？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={8}
                      value={content.practice_log ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, practice_log: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">遇到的主要障碍</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.problems ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, problems: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">你做了哪些调整？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.adjustments ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, adjustments: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              {/* Stage 6: 测试评估 */}
              {activeStage === 6 && (
                <div className="flex flex-col gap-3">
                  <RouteSelector selectedRoutes={selectedRoutes} onToggle={handleRouteToggle} />
                  {selectedRoutes.length > 0 && (
                    <div className="flex flex-col gap-3">
                      {selectedRoutes.map((routeKey) => {
                        const route = ROUTES.find((r) => r.key === routeKey)!
                        const notesKey = `route_notes_${routeKey}`
                        return (
                          <div key={routeKey} className="border border-[#DBEAFE] rounded-xl p-3 bg-[#F8FAFF]">
                            <label className="text-[12px] font-semibold text-[#1D4ED8] mb-1 block">
                              {route.emoji} {route.label} 路线记录
                            </label>
                            <textarea
                              rows={3}
                              className="w-full text-[13px] border border-[#E5E7EB] rounded-lg p-2.5 focus:ring-1 focus:ring-[#1D4ED8] focus:border-[#1D4ED8] outline-none resize-none leading-relaxed"
                              placeholder={`记录「${route.label}」路线的进展、问题、思路…`}
                              value={content[notesKey] ?? ""}
                              onChange={(e) => setContent((prev) => ({ ...prev, [notesKey]: e.target.value }))}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">你用什么方法测试你的方案？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.test_method ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, test_method: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">测试结果是什么？（可以是数据、观察、对比）</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.results ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, results: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">这些结果说明了什么？方案效果如何？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.conclusions ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, conclusions: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              {/* Stage 7: 展示交流 */}
              {activeStage === 7 && (
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">用3句话介绍你的项目：1) 问题是什么 2) 你怎么解决的 3) 效果如何</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={6}
                      placeholder={"1. 我发现了...\n2. 我的解决方法是...\n3. 测试结果显示..."}
                      value={content.pitch_summary ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, pitch_summary: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">你打算向谁展示？（同学/老师/家长/比赛评委）</label>
                    <input
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] outline-none focus:border-[#1D4ED8]"
                      value={content.audience ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, audience: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#374151] block mb-1">你还需要准备什么？</label>
                    <textarea
                      className="w-full border border-[#D1D5DB] rounded-md px-3 py-2 text-[13px] bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] leading-relaxed"
                      rows={3}
                      value={content.preparation ?? ""}
                      onChange={(e) => setContent((c) => ({ ...c, preparation: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between mt-4">
                <div className="flex items-center gap-1 text-[11px] text-[#9CA3AF]">
                  <IconDeviceFloppy size={13} />
                  {saveMsg || `第 ${stageData?.revision_count ?? 0} 次保存`}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="text-[13px] px-3 py-1.5 rounded-md border border-[#D1D5DB] bg-white text-[#6B7280] hover:bg-[#F9FAFB] disabled:opacity-50"
                  >
                    {saving ? "保存中…" : "保存内容"}
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={submitting || saving || stageData?.status === "submitted" || stageData?.status === "approved"}
                    className="text-[13px] px-3 py-1.5 rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    {submitting ? "提交中…"
                      : stageData?.status === "approved" ? "老师已通过"
                      : stageData?.status === "submitted" ? "已提交"
                      : stageData?.status === "rejected" ? "重新提交"
                      : "提交此步"}
                  </button>
                </div>
              </div>
              {stageData?.status === "submitted" && stageData.access?.stage_mode === "strict" && (
                <p className="mt-2 text-[12px] text-[#1E40AF]">已提交，等老师审批通过后才能进入下一步</p>
              )}
              {stageData?.status === "rejected" && (
                <p className="mt-2 text-[12px] text-[#B45309]">
                  老师退回了这一步{stageData.teacher_comment ? `：${stageData.teacher_comment}` : ""}。修改后可以重新提交。
                </p>
              )}

              <FileAttachments projectId={projectId} stageNumber={activeStage} />
            </div>
          </div>

          {/* Right column */}
          <div className="w-[300px] flex-shrink-0 flex flex-col gap-4">
            {/* Tab switcher */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
              <div className="flex border-b border-[#E5E7EB]">
                <button
                  onClick={() => setRightTab("chat")}
                  className={`flex-1 text-[12px] py-2 font-medium transition-colors ${
                    rightTab === "chat"
                      ? "text-[#1D4ED8] border-b-2 border-[#1D4ED8] -mb-px bg-white"
                      : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  AI 对话
                </button>
                <button
                  onClick={() => setRightTab("timeline")}
                  className={`flex-1 text-[12px] py-2 font-medium transition-colors ${
                    rightTab === "timeline"
                      ? "text-[#1D4ED8] border-b-2 border-[#1D4ED8] -mb-px bg-white"
                      : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  思考轨迹
                </button>
              </div>
              <div className={rightTab === "timeline" ? "block" : "hidden"}>
                <div className="flex items-center gap-2 px-3 pt-3 pb-2 border-b border-[#E5E7EB]">
                  <span className="text-[13px] font-semibold text-[#111827]">思考轨迹</span>
                  <span className="text-[11px] text-[#9CA3AF]">第{activeStage}步</span>
                </div>
                <div className="max-h-[400px] overflow-y-auto px-3">
                  <Timeline projectId={projectId} stageNumber={activeStage} />
                </div>
              </div>
            </div>
            <div className={rightTab === "chat" ? "block" : "hidden"}>
              <StageChat projectId={projectId} stageNumber={activeStage} />
            </div>

            {/* Quick info */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-3.5">
              <div className="text-[12px] font-semibold text-[#111827] mb-2">项目信息</div>
              <div className="flex justify-between items-center py-1.5 border-b border-[#F3F4F6] text-[12px]">
                <span className="text-[#9CA3AF]">当前阶段</span>
                <span className="text-[#111827] font-medium">{STAGE_NAMES[activeStage]}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-[#F3F4F6] text-[12px]">
                <span className="text-[#9CA3AF]">修改次数</span>
                <span className="text-[#111827] font-medium">{stageData?.revision_count ?? 0} 次</span>
              </div>
              {project.invite_code && (
                <div className="flex justify-between items-center py-1.5 border-b border-[#F3F4F6] text-[12px]">
                  <span className="text-[#9CA3AF]">邀请码</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[#111827] font-mono font-semibold text-[13px]">{project.invite_code}</span>
                    <button
                      onClick={() => navigator.clipboard.writeText(project.invite_code!)}
                      className="text-[#9CA3AF] hover:text-[#1D4ED8]"
                      title="复制"
                    >
                      <IconCopy size={12} />
                    </button>
                  </div>
                </div>
              )}
              <div className="pt-1.5">
                <Link
                  href={`/student/project/${projectId}/history`}
                  className="block text-center text-[11px] text-[#1D4ED8] hover:text-[#1E40AF] mt-2"
                >
                  查看完整思考轨迹 →
                </Link>
              </div>
              <div className="pt-1">
                <a
                  href={api.export.iterationReport(projectId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center text-[11px] text-[#6B7280] hover:text-[#111827] mt-1 py-1 border border-[#E5E7EB] rounded-lg hover:border-[#D1D5DB]"
                >
                  导出迭代报告 →
                </a>
              </div>
              <div className="pt-1">
                <Link
                  href="/student/learn"
                  className="block text-center text-[11px] text-[#6B7280] hover:text-[#111827] mt-1 py-1 border border-[#E5E7EB] rounded-lg hover:border-[#D1D5DB]"
                >
                  前置学习中心 →
                </Link>
              </div>
              <div className="pt-1.5">
                <span className="text-[12px] text-[#9CA3AF]">成员（{project.members?.length ?? 0}人）</span>
                <div className="mt-1.5 flex flex-col gap-1">
                  {project.members?.map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-[12px]">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-[#DBEAFE] flex items-center justify-center text-[10px] font-semibold text-[#1E40AF]">
                          {m.name[0]}
                        </div>
                        <span className="text-[#111827]">{m.name}</span>
                      </div>
                      <span className="text-[#9CA3AF] text-[10px]">{m.role === "owner" ? "创建者" : "成员"}</span>
                    </div>
                  ))}
                </div>
              </div>
              {ability && (
                <div className="mt-4 pt-4 border-t border-[#E5E7EB]">
                  <p className="text-[11px] font-medium text-[#6B7280] mb-2 uppercase tracking-wide">我的能力</p>
                  <div className="flex justify-center">
                    <RadarChart
                      scores={ability}
                      size={140}
                      maxScore={100}
                    />
                  </div>
                  <a
                    href="/student/profile"
                    className="block text-center text-[11px] text-[#3B82F6] hover:underline mt-1"
                  >
                    查看完整档案 →
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {accessHint && pendingStage !== null && (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center px-4">
          <div className="bg-white rounded-xl shadow-lg p-5 max-w-sm w-full">
            <p className="text-[13px] text-[#374151] leading-relaxed mb-4">{accessHint}</p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { setAccessHint(null); setPendingStage(null) }}
                className="text-[13px] px-3 py-1.5 rounded-md border border-[#D1D5DB] text-[#6B7280] hover:bg-[#F9FAFB]"
              >
                先完成这步
              </button>
              <button
                onClick={() => {
                  if (pendingStage !== null) setActiveStage(pendingStage)
                  setAccessHint(null)
                  setPendingStage(null)
                }}
                className="text-[13px] px-3 py-1.5 rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
              >
                继续跳过
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function NavItem({
  icon, label, active = false, onClick,
}: {
  icon: React.ReactNode; label: string; active?: boolean; onClick?: () => void
}) {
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
