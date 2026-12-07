"use client"

import { useEffect, useState } from "react"
import { api, type TimelineEntry } from "@/lib/api"

const ENTRY_CONFIG: Record<string, { dotBg: string; dotText: string; label: string }> = {
  student_input:   { dotBg: "#DBEAFE", dotText: "#1E40AF", label: "你的想法" },
  ai_response:     { dotBg: "#F3F4F6", dotText: "#6B7280", label: "AI 教练" },
  stage_submit:    { dotBg: "#D1FAE5", dotText: "#065F46", label: "阶段提交" },
  stage_revision:  { dotBg: "#FEF3C7", dotText: "#92400E", label: "修改记录" },
  teacher_comment: { dotBg: "#FEF3C7", dotText: "#92400E", label: "教师批注" },
  failure_record:  { dotBg: "#FEE2E2", dotText: "#991B1B", label: "失败记录" },
  bug_fix:         { dotBg: "#EDE9FE", dotText: "#5B21B6", label: "修复记录" },
  reflection:      { dotBg: "#CFFAFE", dotText: "#164E63", label: "阶段反思" },
}

interface TimelineProps {
  projectId: string
  stageNumber?: number
}

export function Timeline({ projectId, stageNumber }: TimelineProps) {
  const [entries, setEntries] = useState<TimelineEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.timeline.list(projectId, stageNumber)
      .then(setEntries)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [projectId, stageNumber])

  if (loading) return (
    <div className="text-center text-[12px] text-[#9CA3AF] py-6">加载中…</div>
  )

  if (entries.length === 0) return (
    <div className="text-center text-[12px] text-[#9CA3AF] py-6">
      暂无记录。开始对话后，轨迹会出现在这里。
    </div>
  )

  return (
    <div className="flex flex-col gap-3 py-2">
      {entries.map((entry) => {
        const cfg = ENTRY_CONFIG[entry.entry_type] ?? { dotBg: "#F3F4F6", dotText: "#6B7280", label: entry.entry_type }
        const time = new Date(entry.created_at).toLocaleString("zh-CN", {
          month: "numeric", day: "numeric",
          hour: "2-digit", minute: "2-digit",
        })
        return (
          <div key={entry.id} className="flex gap-2.5">
            {/* Dot */}
            <div className="flex flex-col items-center flex-shrink-0 pt-0.5">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-semibold flex-shrink-0"
                style={{ background: cfg.dotBg, color: cfg.dotText }}
              >
                {cfg.label[0]}
              </div>
              <div className="w-px flex-1 bg-[#E5E7EB] mt-1" />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 pb-3">
              <div className="flex items-center gap-2 mb-0.5">
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                  style={{ background: cfg.dotBg, color: cfg.dotText }}
                >
                  {cfg.label}
                </span>
                <span className="text-[10px] text-[#9CA3AF]">{time}</span>
                {stageNumber === undefined && (
                  <span className="text-[10px] text-[#9CA3AF]">· 第{entry.stage_number}步</span>
                )}
              </div>
              <p className="text-[12px] text-[#374151] leading-relaxed line-clamp-3">
                {entry.content}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
