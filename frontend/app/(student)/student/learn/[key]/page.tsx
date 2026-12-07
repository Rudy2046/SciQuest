"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import {
  IconArrowLeft, IconCheck, IconX, IconLoader2, IconChevronRight,
} from "@tabler/icons-react"

interface Module {
  key: string
  title: string
  summary: string
  sections: { heading: string; body: string }[]
  quiz: { q: string; options: string[] }[]
  completed: boolean
  score: number | null
}

type Phase = "reading" | "quiz" | "result"

interface QuizResult {
  correct: number
  total: number
  score: number
  passed: boolean
  correct_answers: number[]
}

export default function LearnModulePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params)
  const [module, setModule] = useState<Module | null>(null)
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState<Phase>("reading")
  const [selected, setSelected] = useState<(number | null)[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<QuizResult | null>(null)
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    api.learning.get(key)
      .then(m => {
        setModule(m)
        setSelected(new Array(m.quiz.length).fill(null))
        if (m.completed) setPhase("result")
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [key])

  async function handleSubmit() {
    if (!module) return
    if (selected.some(s => s === null)) return
    setSubmitting(true)
    setErrorMsg("")
    try {
      const res = await api.learning.complete(key, selected as number[])
      setResult(res)
      setModule(prev => prev ? { ...prev, completed: res.passed, score: res.score } : prev)
      setPhase("result")
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "提交失败，请稍后重试")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
        <div className="flex items-center gap-2 text-[13px] text-[#6B7280]">
          <IconLoader2 size={16} className="animate-spin" />加载中…
        </div>
      </div>
    )
  }

  if (!module) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
        <p className="text-[13px] text-[#9CA3AF]">模块不存在</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F3F4F6]">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Link
          href="/student/learn"
          className="flex items-center gap-1 text-[13px] text-[#6B7280] hover:text-[#111827] mb-6"
        >
          <IconArrowLeft size={14} />返回学习中心
        </Link>

        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-[20px] font-bold text-[#111827]">{module.title}</h1>
            {module.completed && (
              <span className="flex items-center gap-1 text-[11px] font-semibold bg-[#D1FAE5] text-[#065F46] px-2 py-0.5 rounded-full">
                <IconCheck size={11} />已完成 {module.score}分
              </span>
            )}
          </div>
          <p className="text-[13px] text-[#6B7280]">{module.summary}</p>
        </div>

        {/* Phase tabs */}
        <div className="flex gap-1 mb-5 bg-white border border-[#E5E7EB] rounded-xl p-1 w-fit">
          {(["reading", "quiz"] as Phase[]).map((p, i) => (
            <button
              key={p}
              onClick={() => { if (p !== "result") setPhase(p) }}
              className={`text-[12px] px-3 py-1.5 rounded-lg transition-colors ${
                phase === p
                  ? "bg-[#1D4ED8] text-white font-medium"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              {i + 1}. {p === "reading" ? "阅读内容" : "完成测验"}
            </button>
          ))}
        </div>

        {/* Reading phase */}
        {phase === "reading" && (
          <div>
            <div className="flex flex-col gap-4 mb-6">
              {module.sections.map((sec, i) => (
                <div key={i} className="bg-white border border-[#E5E7EB] rounded-xl p-5">
                  <h2 className="text-[14px] font-semibold text-[#111827] mb-2">{sec.heading}</h2>
                  <p className="text-[13px] text-[#374151] leading-relaxed">{sec.body}</p>
                </div>
              ))}
            </div>
            <button
              onClick={() => setPhase("quiz")}
              className="flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]"
            >
              开始测验<IconChevronRight size={15} />
            </button>
          </div>
        )}

        {/* Quiz phase */}
        {phase === "quiz" && (
          <div>
            <div className="flex flex-col gap-5 mb-6">
              {module.quiz.map((q, qi) => (
                <div key={qi} className="bg-white border border-[#E5E7EB] rounded-xl p-5">
                  <p className="text-[13px] font-semibold text-[#111827] mb-3">
                    {qi + 1}. {q.q}
                  </p>
                  <div className="flex flex-col gap-2">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        onClick={() => setSelected(prev => {
                          const next = [...prev]
                          next[qi] = oi
                          return next
                        })}
                        className={`text-left text-[13px] px-3 py-2 rounded-lg border transition-colors ${
                          selected[qi] === oi
                            ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-medium"
                            : "border-[#E5E7EB] text-[#374151] hover:border-[#1D4ED8]"
                        }`}
                      >
                        {String.fromCharCode(65 + oi)}. {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleSubmit}
                disabled={submitting || selected.some(s => s === null)}
                className="flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
              >
                {submitting ? <IconLoader2 size={14} className="animate-spin" /> : null}
                提交答案
              </button>
              {selected.some(s => s === null) && (
                <span className="text-[12px] text-[#9CA3AF]">还有 {selected.filter(s => s === null).length} 题未作答</span>
              )}
            </div>
            {errorMsg && (
              <p className="text-[12px] text-[#EF4444] mt-2">{errorMsg}</p>
            )}
          </div>
        )}

        {/* Result phase */}
        {phase === "result" && (
          <div>
            {result ? (
              <div className={`border rounded-xl p-5 mb-5 ${
                result.passed
                  ? "bg-[#F0FDF4] border-[#86EFAC]"
                  : "bg-[#FFF7ED] border-[#FED7AA]"
              }`}>
                <div className="flex items-center gap-2 mb-1">
                  {result.passed
                    ? <IconCheck size={18} className="text-[#16A34A]" />
                    : <IconX size={18} className="text-[#EA580C]" />
                  }
                  <span className={`text-[15px] font-bold ${result.passed ? "text-[#16A34A]" : "text-[#EA580C]"}`}>
                    {result.passed ? "通过！" : "未通过，可以重试"}
                  </span>
                  <span className="text-[13px] text-[#6B7280] ml-auto">
                    {result.correct}/{result.total} 正确 · {result.score}分
                  </span>
                </div>
                <p className="text-[12px] text-[#6B7280] mt-1">
                  {result.passed
                    ? "很好！你已掌握这个模块的核心内容，可以回到项目继续推进。"
                    : "需要答对至少 2/3 才能通过。重新阅读内容后再试试。"
                  }
                </p>
              </div>
            ) : module.completed ? (
              <div className="bg-[#F0FDF4] border border-[#86EFAC] rounded-xl p-5 mb-5">
                <div className="flex items-center gap-2">
                  <IconCheck size={18} className="text-[#16A34A]" />
                  <span className="text-[14px] font-semibold text-[#16A34A]">已完成 · {module.score}分</span>
                </div>
              </div>
            ) : null}

            {/* Show correct answers if just submitted */}
            {result && (
              <div className="flex flex-col gap-4 mb-6">
                {module.quiz.map((q, qi) => {
                  const isCorrect = selected[qi] === result.correct_answers[qi]
                  return (
                    <div key={qi} className={`border rounded-xl p-4 ${isCorrect ? "border-[#86EFAC] bg-[#F0FDF4]" : "border-[#FCA5A5] bg-[#FFF5F5]"}`}>
                      <p className="text-[12px] font-semibold text-[#111827] mb-2">{qi + 1}. {q.q}</p>
                      {q.options.map((opt, oi) => {
                        const isAnswer = oi === result.correct_answers[qi]
                        const isPicked = oi === selected[qi]
                        return (
                          <div key={oi} className={`text-[12px] px-2 py-1 rounded mb-1 ${
                            isAnswer ? "text-[#16A34A] font-semibold" :
                            isPicked && !isAnswer ? "text-[#DC2626] line-through" :
                            "text-[#6B7280]"
                          }`}>
                            {String.fromCharCode(65 + oi)}. {opt}
                            {isAnswer && " ✓"}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )}

            <div className="flex gap-2">
              {(!result?.passed) && (
                <button
                  onClick={() => {
                    setSelected(new Array(module.quiz.length).fill(null))
                    setResult(null)
                    setPhase("reading")
                  }}
                  className="text-[13px] font-medium px-4 py-2 border border-[#E5E7EB] rounded-lg text-[#374151] hover:bg-[#F9FAFB]"
                >
                  重新学习
                </button>
              )}
              <Link
                href="/student/learn"
                className="text-[13px] font-medium px-4 py-2 bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]"
              >
                返回模块列表
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
