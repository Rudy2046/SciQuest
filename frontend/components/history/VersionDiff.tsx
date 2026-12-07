"use client"

import { useEffect, useState } from "react"
import { api, type VersionInfo } from "@/lib/api"

interface VersionDiffProps {
  projectId: string
  stageNumber: number
  stageName: string
}

const FIELD_LABELS: Record<string, string> = {
  phenomenon: "现象描述",
  affected_group: "受影响群体",
  severity: "严重程度",
  summary: "一句话总结",
  root_cause: "根本原因分析",
  ideal_state: "理想状态",
  ideas: "解决方案思路",
  innovation_point: "创新点",
  constraints: "主要限制",
  selected_idea: "选定方案",
  materials: "所需材料/工具",
  steps: "实施步骤",
  practice_log: "实践日志",
  problems: "遇到的障碍",
  adjustments: "所做调整",
  test_method: "测试方法",
  results: "测试结果",
  conclusions: "结论",
  pitch_summary: "项目介绍",
  audience: "展示对象",
  preparation: "准备事项",
}

function diffContent(
  before: Record<string, unknown>,
  after: Record<string, unknown>
): { key: string; before: string; after: string; changed: boolean }[] {
  const allKeys = new Set([...Object.keys(before), ...Object.keys(after)])
  return Array.from(allKeys)
    .filter(k => !k.startsWith("_"))
    .map(k => ({
      key: k,
      before: String(before[k] ?? ""),
      after: String(after[k] ?? ""),
      changed: String(before[k] ?? "") !== String(after[k] ?? ""),
    }))
}

function FieldRow({
  label,
  valueBefore,
  valueAfter,
  changed,
}: {
  label: string
  valueBefore: string
  valueAfter: string
  changed: boolean
}) {
  return (
    <div className={`grid grid-cols-2 gap-3 py-2 border-b border-[#F3F4F6] text-[12px] ${changed ? "bg-[#FFFBEB]" : ""}`}>
      <div className="col-span-2 text-[10px] font-semibold text-[#9CA3AF] uppercase tracking-wide px-1">
        {label}
        {changed && <span className="ml-1 text-[#F59E0B]">（已修改）</span>}
      </div>
      <div className={`px-2 py-1 rounded text-[#374151] whitespace-pre-wrap leading-relaxed ${changed ? "bg-[#FEE2E2]/40" : "bg-[#F9FAFB]"}`}>
        {valueBefore || <span className="text-[#9CA3AF] italic">（空）</span>}
      </div>
      <div className={`px-2 py-1 rounded text-[#374151] whitespace-pre-wrap leading-relaxed ${changed ? "bg-[#D1FAE5]/50" : "bg-[#F9FAFB]"}`}>
        {valueAfter || <span className="text-[#9CA3AF] italic">（空）</span>}
      </div>
    </div>
  )
}

export function VersionDiff({ projectId, stageNumber, stageName }: VersionDiffProps) {
  const [versions, setVersions] = useState<VersionInfo[]>([])
  const [currentStageContent, setCurrentStageContent] = useState<Record<string, unknown>>({})
  const [leftIdx, setLeftIdx] = useState(0)
  const [rightIdx, setRightIdx] = useState(1)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      api.stages.listVersions(projectId, stageNumber),
      api.stages.get(projectId, stageNumber),
    ])
      .then(([vers, stage]) => {
        setVersions(vers)
        setCurrentStageContent(stage.content)
        setLeftIdx(0)
        setRightIdx(vers.length > 0 ? vers.length : -1)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [projectId, stageNumber])

  if (loading) return <div className="text-[12px] text-[#9CA3AF] p-4">加载中…</div>

  if (versions.length === 0) {
    return (
      <div className="text-center text-[12px] text-[#9CA3AF] py-6">
        暂无历史版本。第一次保存后，版本记录将在这里出现。
      </div>
    )
  }

  // Build version list: versions from DB + "current" as the latest
  const allVersions: VersionInfo[] = [
    ...versions,
    {
      id: "current",
      version_num: versions.length + 1,
      content: currentStageContent,
      change_reason: null,
      created_at: new Date().toISOString(),
    },
  ]

  const leftVer = allVersions[leftIdx]
  const rightVer = rightIdx >= 0 && rightIdx < allVersions.length ? allVersions[rightIdx] : null

  const diffRows = rightVer ? diffContent(leftVer.content, rightVer.content) : []

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString("zh-CN", {
      month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    })
  }

  return (
    <div>
      {/* Version selector */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex-1">
          <label className="text-[10px] text-[#9CA3AF] block mb-1">对比版本（左）</label>
          <select
            value={leftIdx}
            onChange={e => setLeftIdx(Number(e.target.value))}
            className="w-full text-[12px] border border-[#E5E7EB] rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
          >
            {allVersions.map((v, i) => (
              <option key={v.id} value={i}>
                v{v.version_num} {i === allVersions.length - 1 ? "（当前）" : formatDate(v.created_at)}
              </option>
            ))}
          </select>
        </div>
        <div className="text-[#9CA3AF] mt-4">→</div>
        <div className="flex-1">
          <label className="text-[10px] text-[#9CA3AF] block mb-1">对比版本（右）</label>
          <select
            value={rightIdx}
            onChange={e => setRightIdx(Number(e.target.value))}
            className="w-full text-[12px] border border-[#E5E7EB] rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
          >
            {allVersions.map((v, i) => (
              <option key={v.id} value={i}>
                v{v.version_num} {i === allVersions.length - 1 ? "（当前）" : formatDate(v.created_at)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Version headers */}
      {rightVer && (
        <>
          <div className="grid grid-cols-2 gap-3 mb-2 text-[11px]">
            <div className="px-2 py-1.5 bg-[#FEE2E2]/40 rounded-lg">
              <span className="font-semibold text-[#991B1B]">v{leftVer.version_num}</span>
              <span className="text-[#6B7280] ml-1">{formatDate(leftVer.created_at)}</span>
              {leftVer.change_reason && (
                <p className="text-[#6B7280] mt-0.5">"{leftVer.change_reason}"</p>
              )}
            </div>
            <div className="px-2 py-1.5 bg-[#D1FAE5]/40 rounded-lg">
              <span className="font-semibold text-[#065F46]">v{rightVer.version_num}</span>
              {rightVer.id === "current" ? (
                <span className="text-[#6B7280] ml-1">当前版本</span>
              ) : (
                <span className="text-[#6B7280] ml-1">{formatDate(rightVer.created_at)}</span>
              )}
              {rightVer.change_reason && (
                <p className="text-[#6B7280] mt-0.5">"{rightVer.change_reason}"</p>
              )}
            </div>
          </div>

          {/* Diff rows */}
          <div className="border border-[#E5E7EB] rounded-xl overflow-hidden">
            {diffRows.length === 0 ? (
              <p className="text-center text-[12px] text-[#9CA3AF] py-4">内容相同</p>
            ) : (
              diffRows.map(row => (
                <FieldRow
                  key={row.key}
                  label={FIELD_LABELS[row.key] ?? row.key}
                  valueBefore={row.before}
                  valueAfter={row.after}
                  changed={row.changed}
                />
              ))
            )}
          </div>

          <p className="text-[10px] text-[#9CA3AF] mt-2">
            {diffRows.filter(r => r.changed).length} 个字段已修改 · 共 {diffRows.length} 个字段
          </p>
        </>
      )}
    </div>
  )
}
