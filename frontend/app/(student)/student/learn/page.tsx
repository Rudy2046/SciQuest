"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import { IconBook2, IconCheck, IconArrowLeft, IconLoader2 } from "@tabler/icons-react"

interface ModuleSummary {
  key: string
  title: string
  stage_hint: number[]
  summary: string
  section_count: number
  quiz_count: number
  completed: boolean
  score: number | null
}

const STAGE_NAMES: Record<number, string> = {
  1: "问题发现", 2: "深入理解", 3: "探索方案",
  4: "方案设计", 5: "动手实践", 6: "测试评估", 7: "展示交流",
}

export default function LearnPage() {
  const [modules, setModules] = useState<ModuleSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.learning.list()
      .then(setModules)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const completedCount = modules.filter(m => m.completed).length

  return (
    <div className="min-h-screen bg-[#F3F4F6]">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Link
          href="/student/dashboard"
          className="flex items-center gap-1 text-[13px] text-[#6B7280] hover:text-[#111827] mb-6"
        >
          <IconArrowLeft size={14} />返回我的项目
        </Link>

        <div className="mb-6">
          <h1 className="text-[22px] font-bold text-[#111827]">前置学习中心</h1>
          <p className="text-[13px] text-[#6B7280] mt-1">
            在开始或深入某个阶段前，先学习相关方法论，能让你的项目走得更扎实。
          </p>
          {!loading && (
            <p className="text-[12px] text-[#10B981] mt-1">
              已完成 {completedCount} / {modules.length} 个模块
            </p>
          )}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-[13px] text-[#6B7280]">
            <IconLoader2 size={16} className="animate-spin" />加载中…
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {modules.map(m => (
              <Link
                key={m.key}
                href={`/student/learn/${m.key}`}
                className="bg-white border border-[#E5E7EB] rounded-xl p-4 hover:border-[#1D4ED8] hover:shadow-sm transition-all block"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      m.completed ? "bg-[#D1FAE5]" : "bg-[#EFF6FF]"
                    }`}>
                      {m.completed
                        ? <IconCheck size={18} className="text-[#10B981]" />
                        : <IconBook2 size={18} className="text-[#1D4ED8]" />
                      }
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-[#111827]">{m.title}</h3>
                      <p className="text-[12px] text-[#6B7280] mt-0.5">{m.summary}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">
                          {m.section_count} 节内容 · {m.quiz_count} 道测验
                        </span>
                        {m.stage_hint.map(s => (
                          <span key={s} className="text-[10px] bg-[#EFF6FF] text-[#1D4ED8] px-1.5 py-0.5 rounded">
                            {STAGE_NAMES[s]}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  {m.completed && m.score !== null && (
                    <span className="text-[12px] font-semibold text-[#10B981] flex-shrink-0">
                      {m.score}分
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
