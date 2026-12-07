"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import ClassStudents from "@/components/teacher/ClassStudents"
import { IconLayoutKanban, IconUsers, IconUserCircle, IconPlus, IconLoader2 } from "@tabler/icons-react"

interface ClassInfo {
  id: string
  name: string
  school: string | null
  stage_mode: string
  invite_code: string | null
  created_at: string
}

const STAGE_MODE_OPTIONS = [
  { value: "free",    label: "自由模式",  desc: "所有步骤随时可进入，无拦截" },
  { value: "guided",  label: "引导模式",  desc: "跳步时弹轻提示，学生可选择忽略（默认）" },
  { value: "strict",  label: "严格模式",  desc: "必须教师审批才能进入下一步" },
]

export default function TeacherSettingsPage() {
  const [classes, setClasses] = useState<ClassInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [newSchool, setNewSchool] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [savingMode, setSavingMode] = useState<string | null>(null)

  useEffect(() => {
    api.teacher.classes.list()
      .then(setClasses)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    try {
      const cls = await api.teacher.classes.create(newName.trim(), newSchool.trim() || undefined)
      setClasses(prev => [cls as ClassInfo, ...prev])
      setNewName("")
      setNewSchool("")
      setShowCreate(false)
    } catch (err) {
      console.error(err)
    } finally {
      setCreating(false)
    }
  }

  async function handleModeChange(classId: string, mode: string) {
    setSavingMode(classId)
    try {
      await api.teacher.classes.updateSettings(classId, mode)
      setClasses(prev => prev.map(c => c.id === classId ? { ...c, stage_mode: mode } : c))
    } catch (err) {
      console.error(err)
    } finally {
      setSavingMode(null)
    }
  }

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
        <Link href="/teacher/settings" className="flex items-center gap-2 px-4 py-[7px] text-[13px] bg-[#1E3A5F] text-[#60A5FA] font-medium border-r-2 border-[#3B82F6]">
          <IconUsers size={15} /><span>班级设置</span>
        </Link>
        <div className="mt-auto px-4 pb-2">
          <div className="flex items-center gap-2 px-0 py-[7px] text-[13px] text-[#9CA3AF]">
            <IconUserCircle size={15} /><span>教师</span>
          </div>
        </div>
      </nav>

      {/* Main */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-[18px] font-semibold text-[#111827]">班级设置</h1>
            <p className="text-[12px] text-[#6B7280] mt-0.5">管理班级和阶段灵活度模式</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 text-[13px] font-medium px-3 py-2 bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]"
          >
            <IconPlus size={15} />创建班级
          </button>
        </div>

        {/* Create form */}
        {showCreate && (
          <form onSubmit={handleCreate} className="bg-white border border-[#1D4ED8] rounded-xl p-4 mb-4">
            <h3 className="text-[13px] font-semibold text-[#111827] mb-3">新建班级</h3>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-[11px] text-[#6B7280] block mb-1">班级名称 *</label>
                <input
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="如：少年科创院2024届"
                  required
                  className="w-full text-[13px] border border-[#E5E7EB] rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#6B7280] block mb-1">学校名称</label>
                <input
                  value={newSchool}
                  onChange={e => setNewSchool(e.target.value)}
                  placeholder="（选填）"
                  className="w-full text-[13px] border border-[#E5E7EB] rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowCreate(false)} className="text-[13px] px-3 py-1.5 border border-[#E5E7EB] rounded-lg text-[#6B7280] hover:bg-[#F9FAFB]">
                取消
              </button>
              <button type="submit" disabled={creating} className="text-[13px] px-3 py-1.5 bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50">
                {creating ? "创建中…" : "创建"}
              </button>
            </div>
          </form>
        )}

        {/* Class list */}
        {loading ? (
          <div className="flex items-center gap-2 text-[13px] text-[#6B7280] py-8">
            <IconLoader2 size={16} className="animate-spin" />加载中…
          </div>
        ) : classes.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-[13px] text-[#9CA3AF]">还没有班级，点击「创建班级」开始</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {classes.map(cls => (
              <div key={cls.id} className="bg-white border border-[#E5E7EB] rounded-xl p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#111827]">{cls.name}</h3>
                    {cls.school && <p className="text-[12px] text-[#6B7280]">{cls.school}</p>}
                  </div>
                  {savingMode === cls.id && (
                    <IconLoader2 size={14} className="animate-spin text-[#6B7280] mt-1" />
                  )}
                </div>

                {/* Stage mode selector */}
                <div>
                  <label className="text-[11px] text-[#6B7280] block mb-2">阶段推进模式</label>
                  <div className="flex gap-2">
                    {STAGE_MODE_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => handleModeChange(cls.id, opt.value)}
                        disabled={savingMode === cls.id}
                        title={opt.desc}
                        className={`flex-1 text-[12px] py-2 px-2 rounded-lg border transition-colors text-center ${
                          cls.stage_mode === opt.value
                            ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-medium"
                            : "border-[#E5E7EB] text-[#6B7280] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-[#9CA3AF] mt-1.5">
                    当前：{STAGE_MODE_OPTIONS.find(o => o.value === cls.stage_mode)?.desc}
                  </p>
                </div>

                <ClassStudents classId={cls.id} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
