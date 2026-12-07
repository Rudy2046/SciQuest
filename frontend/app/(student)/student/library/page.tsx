"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { IconFlask, IconBook, IconChartRadar, IconTrophy, IconHistory, IconUserCircle, IconLoader2 } from "@tabler/icons-react"
import { api } from "@/lib/api"

interface Template {
  id: string
  title: string
  subject: string
  difficulty: string
  description: string
}

const SUBJECTS = ["全部", "物理", "生物", "化学", "工程", "信息"]
const DIFFICULTIES = ["全部", "入门", "进阶", "挑战"]

const DIFFICULTY_STYLES: Record<string, string> = {
  入门: "bg-[#D1FAE5] text-[#10B981]",
  进阶: "bg-[#FEF3C7] text-[#F59E0B]",
  挑战: "bg-[#FEE2E2] text-[#EF4444]",
}

export default function LibraryPage() {
  const router = useRouter()
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [subject, setSubject] = useState("全部")
  const [difficulty, setDifficulty] = useState("全部")
  const [usingId, setUsingId] = useState<string | null>(null)
  const [useError, setUseError] = useState("")

  useEffect(() => {
    api.templates.list()
      .then(setTemplates)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = templates.filter((t) =>
    (subject === "全部" || t.subject === subject) &&
    (difficulty === "全部" || t.difficulty === difficulty)
  )

  async function handleUse(t: Template) {
    setUsingId(t.id)
    setUseError("")
    try {
      const res = await api.templates.use(t.id)
      router.push(`/student/project/${res.project_id}`)
    } catch (err: unknown) {
      setUseError(err instanceof Error ? err.message : "创建失败")
      setUsingId(null)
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
        <NavItem icon={<IconFlask size={15} />} label="我的项目" onClick={() => router.push("/student/dashboard")} />
        <NavItem icon={<IconBook size={15} />} label="项目库" active />
        <NavItem icon={<IconChartRadar size={15} />} label="能力档案" onClick={() => router.push("/student/profile")} />
        <div className="h-3" />
        <div className="px-4 mb-1.5">
          <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wide">成长</span>
        </div>
        <NavItem icon={<IconTrophy size={15} />} label="成就徽章" onClick={() => router.push("/student/badges")} />
        <NavItem icon={<IconHistory size={15} />} label="迭代记录" />
        <div className="mt-auto px-4 pb-2">
          <NavItem icon={<IconUserCircle size={15} />} label="我的账号" />
        </div>
      </nav>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 py-3 bg-white border-b border-[#E5E7EB] flex items-center">
          <span className="text-sm font-medium text-[#111827]">项目库</span>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Filter bar */}
          <div className="flex flex-col gap-2.5 mb-5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] text-[#9CA3AF] w-8">学科</span>
              {SUBJECTS.map((s) => (
                <Chip key={s} label={s} active={subject === s} onClick={() => setSubject(s)} />
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] text-[#9CA3AF] w-8">难度</span>
              {DIFFICULTIES.map((d) => (
                <Chip key={d} label={d} active={difficulty === d} onClick={() => setDifficulty(d)} />
              ))}
            </div>
          </div>

          {useError && <p className="text-xs text-[#EF4444] mb-3">{useError}</p>}

          {loading ? (
            <div className="flex items-center justify-center h-48 text-[#9CA3AF] text-sm gap-2">
              <IconLoader2 size={16} className="animate-spin" /> 加载中…
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-[#9CA3AF] text-sm">
              没有匹配的模板
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((t) => (
                <div
                  key={t.id}
                  className="bg-white border border-[#E5E7EB] rounded-xl p-4 flex flex-col"
                >
                  <h3 className="text-[16px] font-semibold text-[#111827] mb-2 line-clamp-2">{t.title}</h3>
                  <div className="flex items-center gap-1.5 mb-2.5">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E40AF]">
                      {t.subject}
                    </span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${DIFFICULTY_STYLES[t.difficulty] ?? "bg-[#F3F4F6] text-[#6B7280]"}`}>
                      {t.difficulty}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#6B7280] leading-relaxed flex-1 line-clamp-4">{t.description}</p>
                  <button
                    onClick={() => handleUse(t)}
                    disabled={usingId === t.id}
                    className="mt-3 w-full text-[13px] py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white disabled:opacity-60"
                  >
                    {usingId === t.id ? "创建中…" : "用此模板创建"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`text-[12px] px-3 py-1 rounded-full transition-colors ${
        active
          ? "bg-[#1E40AF] text-white"
          : "bg-white border border-[#E5E7EB] text-[#6B7280] hover:border-[#D1D5DB]"
      }`}
    >
      {label}
    </button>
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
