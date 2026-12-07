"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { api, type StageData } from "@/lib/api"
import { Timeline } from "@/components/timeline/Timeline"
import StarRating from "@/components/StarRating"
import {
  IconArrowLeft, IconCheck, IconX, IconLoader2,
  IconLayoutKanban, IconUsers, IconUserCircle,
} from "@tabler/icons-react"

const STAGE_NAMES: Record<number, string> = {
  1: "问题发现", 2: "深入理解", 3: "探索方案",
  4: "方案设计", 5: "动手实践", 6: "测试评估", 7: "展示交流",
}

const STAGE_DIMS: Record<number, [string, string]> = {
  1: ["逻辑思维", "研究能力"],
  2: ["研究能力", "逻辑思维"],
  3: ["逻辑思维", "协作能力"],
  4: ["逻辑思维", "动手实践"],
  5: ["动手实践", "抗挫力"],
  6: ["动手实践", "研究能力"],
  7: ["表达能力", "协作能力"],
}

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string }> = {
  approved:    { label: "已通过", dot: "#10B981", text: "#065F46" },
  submitted:   { label: "待审批", dot: "#1D4ED8", text: "#1E40AF" },
  rejected:    { label: "已驳回", dot: "#F59E0B", text: "#92400E" },
  in_progress: { label: "进行中", dot: "#D1D5DB", text: "#6B7280" },
}

export default function TeacherProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const [selectedStage, setSelectedStage] = useState(1)
  const [stageData, setStageData] = useState<StageData | null>(null)
  const [allStages, setAllStages] = useState<StageData[]>([])
  const [loading, setLoading] = useState(true)
  const [rejectComment, setRejectComment] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const [actionMsg, setActionMsg] = useState("")
  const [approveScores, setApproveScores] = useState({ dim1: 3, dim2: 3 })
  const [projectStatus, setProjectStatus] = useState<string | null>(null)
  const [issuing, setIssuing] = useState(false)
  const [issuedHash, setIssuedHash] = useState<string | null>(null)
  const [issueError, setIssueError] = useState("")

  // Load project status (for certificate issuing)
  useEffect(() => {
    api.projects.get(projectId)
      .then(p => setProjectStatus(p.status))
      .catch(() => setProjectStatus(null))
  }, [projectId])

  async function handleIssueCertificate() {
    setIssuing(true)
    setIssueError("")
    try {
      const res = await api.certificate.issue(projectId)
      setIssuedHash(res.hash)
    } catch (e: unknown) {
      setIssueError(e instanceof Error ? e.message : "颁发失败")
    } finally {
      setIssuing(false)
    }
  }

  // Load all stages overview
  useEffect(() => {
    Promise.all(
      Array.from({ length: 7 }, (_, i) =>
        api.stages.get(projectId, i + 1).catch(() => null)
      )
    ).then(results => {
      const valid = results.filter(Boolean) as StageData[]
      setAllStages(valid)
      setLoading(false)
    })
  }, [projectId])

  // Load selected stage
  useEffect(() => {
    api.stages.get(projectId, selectedStage).then(setStageData).catch(console.error)
  }, [projectId, selectedStage])

  async function handleApprove() {
    setActionLoading(true)
    setActionMsg("")
    try {
      await api.teacher.approve(projectId, selectedStage, {
        dim1_score: approveScores.dim1,
        dim2_score: approveScores.dim2,
      })
      setApproveScores({ dim1: 3, dim2: 3 })
      setActionMsg("✓ 已通过")
      const refreshed = await api.stages.get(projectId, selectedStage)
      setStageData(refreshed)
      setAllStages(prev => prev.map(s => s.stage_number === selectedStage ? refreshed : s))
      setProjectStatus((await api.projects.get(projectId)).status)
    } catch (e: unknown) {
      setActionMsg(e instanceof Error ? e.message : "操作失败")
    } finally {
      setActionLoading(false)
    }
  }

  async function handleReject() {
    if (!rejectComment.trim()) { setActionMsg("请填写驳回理由"); return }
    setActionLoading(true)
    setActionMsg("")
    try {
      await api.teacher.reject(projectId, selectedStage, rejectComment)
      setActionMsg("✓ 已驳回")
      setRejectComment("")
      const refreshed = await api.stages.get(projectId, selectedStage)
      setStageData(refreshed)
      setAllStages(prev => prev.map(s => s.stage_number === selectedStage ? refreshed : s))
      setProjectStatus((await api.projects.get(projectId)).status)
    } catch (e: unknown) {
      setActionMsg(e instanceof Error ? e.message : "操作失败")
    } finally {
      setActionLoading(false)
    }
  }

  const currentStage = allStages.find(s => s.stage_number === selectedStage)
  const isSubmitted = currentStage?.status === "submitted"

  return (
    <div className="flex h-screen bg-[#F3F4F6]">
      {/* Sidebar */}
      <nav className="w-[220px] flex-shrink-0 bg-[#111827] flex flex-col py-4">
        <div className="px-4 pb-4 mb-3 border-b border-[#374151]">
          <span className="text-base font-semibold text-white">Sci<span className="text-[#60A5FA]">Quest</span></span>
          <span className="text-[11px] text-[#6B7280] ml-1">教师端</span>
        </div>
        <Link href="/teacher/dashboard" className="flex items-center gap-2 px-4 py-[7px] text-[13px] text-[#9CA3AF] hover:bg-[#1F2937] hover:text-white">
          <IconLayoutKanban size={15} /><span>班级看板</span>
        </Link>
        <Link href="/teacher/settings" className="flex items-center gap-2 px-4 py-[7px] text-[13px] text-[#9CA3AF] hover:bg-[#1F2937] hover:text-white">
          <IconUsers size={15} /><span>班级设置</span>
        </Link>
        <div className="mt-auto px-4 pb-2">
          <div className="flex items-center gap-2 px-0 py-[7px] text-[13px] text-[#9CA3AF]">
            <IconUserCircle size={15} /><span>教师</span>
          </div>
        </div>
      </nav>

      {/* Main */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Stage list */}
        <div className="w-[240px] flex-shrink-0 bg-white border-r border-[#E5E7EB] overflow-y-auto p-4">
          <Link href="/teacher/dashboard" className="flex items-center gap-1 text-[12px] text-[#6B7280] hover:text-[#111827] mb-4">
            <IconArrowLeft size={14} />返回看板
          </Link>
          <h2 className="text-[13px] font-semibold text-[#111827] mb-3">七步进度</h2>
          {loading ? (
            <div className="flex items-center gap-1 text-[12px] text-[#9CA3AF]">
              <IconLoader2 size={14} className="animate-spin" />加载中
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {Array.from({ length: 7 }, (_, i) => i + 1).map(num => {
                const stage = allStages.find(s => s.stage_number === num)
                const cfg = STATUS_CONFIG[stage?.status ?? "in_progress"]
                return (
                  <button
                    key={num}
                    onClick={() => setSelectedStage(num)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors ${
                      selectedStage === num ? "bg-[#EFF6FF]" : "hover:bg-[#F9FAFB]"
                    }`}
                  >
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: cfg.dot }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-medium text-[#111827]">{num}. {STAGE_NAMES[num]}</div>
                      <div className="text-[10px]" style={{ color: cfg.text }}>{cfg.label}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Center: Stage content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Certificate issuing (only for completed projects) */}
          {projectStatus === "completed" && (
            <div className="mb-4 p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12px] font-semibold text-[#065F46]">项目已完成，可颁发能力证书</p>
                <button
                  onClick={handleIssueCertificate}
                  disabled={issuing || issuedHash !== null}
                  className="flex items-center gap-1.5 text-[12px] font-medium py-1.5 px-3 rounded-lg bg-[#10B981] text-white hover:bg-[#059669] disabled:opacity-50"
                >
                  {issuing ? "颁发中…" : issuedHash ? "已颁发" : "颁发能力证书"}
                </button>
              </div>
              {issuedHash && (
                <div className="mt-2 pt-2 border-t border-[#BBF7D0]">
                  <a
                    href={"/verify/" + issuedHash}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[12px] font-medium text-[#1E40AF] hover:underline"
                  >
                    查看证书 →
                  </a>
                  <span className="ml-2 font-mono text-[11px] text-[#9CA3AF]">/verify/{issuedHash.slice(0, 16)}…</span>
                </div>
              )}
              {issueError && (
                <p className="text-[11px] text-[#EF4444] mt-2">{issueError}</p>
              )}
            </div>
          )}
          <h3 className="text-[15px] font-semibold text-[#111827] mb-4">
            第{selectedStage}步 · {STAGE_NAMES[selectedStage]}
          </h3>
          {stageData ? (
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              {Object.entries(stageData.content)
                .filter(([k]) => !k.startsWith("_") && !["routes", "selected_routes"].includes(k))
                .map(([key, value]) => (
                  <div key={key} className="mb-3 pb-3 border-b border-[#F3F4F6] last:border-0 last:mb-0 last:pb-0">
                    <div className="text-[10px] font-semibold text-[#9CA3AF] uppercase mb-1">{key}</div>
                    <div className="text-[13px] text-[#374151] leading-relaxed whitespace-pre-wrap">
                      {value != null && value !== "" && value !== false
                        ? String(value)
                        : <span className="text-[#D1D5DB] italic">（未填写）</span>
                      }
                    </div>
                  </div>
                ))}
              {Object.keys(stageData.content).length === 0 && (
                <p className="text-[13px] text-[#9CA3AF]">学生尚未填写此步骤内容。</p>
              )}
              <div className="mt-3 pt-3 border-t border-[#F3F4F6] flex items-center gap-3 text-[11px] text-[#9CA3AF]">
                <span>修改次数：{stageData.revision_count}</span>
                <span>状态：{STATUS_CONFIG[stageData.status]?.label}</span>
                {stageData.teacher_comment && (
                  <span className="text-[#F59E0B]">批注：{stageData.teacher_comment}</span>
                )}
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-[#9CA3AF]">选择左侧阶段查看内容</div>
          )}
        </div>

        {/* Right: Actions + Timeline */}
        <div className="w-[300px] flex-shrink-0 border-l border-[#E5E7EB] overflow-y-auto p-4 bg-white">
          {/* Approval panel */}
          {isSubmitted && (
            <div className="mb-4 p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl">
              <p className="text-[12px] font-semibold text-[#1E40AF] mb-3">
                第{selectedStage}步 待审批
              </p>
              <div className="mb-3 p-3 bg-[#F9FAFB] rounded-lg">
                <p className="text-[11px] text-[#6B7280] mb-2 font-medium">能力评分（选填）</p>
                <StarRating
                  label={STAGE_DIMS[selectedStage]?.[0] ?? "维度1"}
                  value={approveScores.dim1}
                  onChange={(v) => setApproveScores(s => ({ ...s, dim1: v }))}
                />
                <StarRating
                  label={STAGE_DIMS[selectedStage]?.[1] ?? "维度2"}
                  value={approveScores.dim2}
                  onChange={(v) => setApproveScores(s => ({ ...s, dim2: v }))}
                />
              </div>
              <button
                onClick={handleApprove}
                disabled={actionLoading}
                className="w-full flex items-center justify-center gap-1.5 text-[13px] font-medium py-2 rounded-lg bg-[#10B981] text-white hover:bg-[#059669] mb-2 disabled:opacity-50"
              >
                <IconCheck size={14} />通过
              </button>
              <textarea
                rows={2}
                placeholder="驳回理由（必填）"
                value={rejectComment}
                onChange={e => setRejectComment(e.target.value)}
                className="w-full text-[12px] border border-[#E5E7EB] rounded-lg p-2 resize-none mb-2 focus:outline-none focus:ring-1 focus:ring-[#F59E0B]"
              />
              <button
                onClick={handleReject}
                disabled={actionLoading}
                className="w-full flex items-center justify-center gap-1.5 text-[13px] font-medium py-2 rounded-lg bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A] disabled:opacity-50"
              >
                <IconX size={14} />驳回
              </button>
              {actionMsg && (
                <p className={`text-[11px] mt-2 text-center ${actionMsg.startsWith("✓") ? "text-[#10B981]" : "text-[#EF4444]"}`}>
                  {actionMsg}
                </p>
              )}
            </div>
          )}

          {/* Timeline */}
          <div>
            <p className="text-[12px] font-semibold text-[#111827] mb-2">思考轨迹</p>
            <Timeline projectId={projectId} stageNumber={selectedStage} />
          </div>
        </div>
      </div>
    </div>
  )
}
