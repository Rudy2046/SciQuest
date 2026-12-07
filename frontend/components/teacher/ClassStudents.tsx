"use client"

import { useState } from "react"
import { api } from "@/lib/api"
import { IconLoader2 } from "@tabler/icons-react"

interface Student {
  id: string
  username: string
  name: string
  original_class: string | null
  profile_public: boolean
}

interface Credential {
  username: string
  name: string
  password: string
}

function credentialText(list: Credential[]) {
  return list.map(c => `${c.name}  用户名：${c.username}  密码：${c.password}`).join("\n")
}

export default function ClassStudents({ classId }: { classId: string }) {
  const [students, setStudents] = useState<Student[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [lines, setLines] = useState("")
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState("")
  const [created, setCreated] = useState<Credential[]>([])
  const [skipped, setSkipped] = useState<{ line: string; reason: string }[]>([])
  const [copied, setCopied] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ name: "", username: "", original_class: "" })
  const [editError, setEditError] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)

  async function load() {
    setLoading(true)
    try {
      setStudents(await api.teacher.classStudents(classId))
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault()
    if (!lines.trim()) return
    setImporting(true)
    setError("")
    try {
      const result = await api.teacher.students.import(classId, lines)
      setCreated(result.created)
      setSkipped(result.skipped)
      setCopied(false)
      if (result.created.length) setLines("")
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "导入失败")
    } finally {
      setImporting(false)
    }
  }

  async function handleReset(student: Student) {
    if (!confirm(`确定重置「${student.name}」的密码？旧密码将立即失效。`)) return
    try {
      const { password } = await api.teacher.students.resetPassword(student.id)
      setCreated([{ username: student.username, name: student.name, password }])
      setSkipped([])
      setCopied(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "重置失败")
    }
  }

  function startEdit(student: Student) {
    setEditingId(student.id)
    setEditForm({ name: student.name, username: student.username, original_class: student.original_class ?? "" })
    setEditError("")
  }

  async function saveEdit(student: Student) {
    const form = {
      name: editForm.name.trim(),
      username: editForm.username.trim(),
      original_class: editForm.original_class.trim(),
    }
    // Same rules as the server, so mistakes get a readable message.
    if (!form.name) return setEditError("姓名不能为空")
    if (!/^[A-Za-z0-9_]{3,30}$/.test(form.username)) return setEditError("用户名只能是 3–30 位字母、数字或下划线")
    if (form.original_class.length > 20) return setEditError("行政班最多 20 个字")
    if (form.username !== student.username &&
        !confirm(`改用户名后，「${form.name}」要用新用户名「${form.username}」登录，旧用户名「${student.username}」立刻失效。确定吗？`)) return
    setSavingEdit(true)
    setEditError("")
    try {
      const updated = await api.teacher.students.update(student.id, form)
      setStudents(prev => (prev ?? []).map(s => s.id === student.id ? { ...s, ...updated } : s))
      setEditingId(null)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "保存失败")
    } finally {
      setSavingEdit(false)
    }
  }

  async function toggleVisibility(student: Student) {
    await api.teacher.students.setVisibility(student.id, !student.profile_public)
    setStudents(prev => (prev ?? []).map(s =>
      s.id === student.id ? { ...s, profile_public: !s.profile_public } : s
    ))
  }

  async function copyCredentials() {
    await navigator.clipboard.writeText(credentialText(created))
    setCopied(true)
  }

  return (
    <div className="mt-3 pt-3 border-t border-[#E5E7EB]">
      <div className="flex items-center gap-4">
        <button onClick={load} className="text-[12px] text-[#3B82F6] hover:underline">
          {students ? "刷新学生名单" : "学生名单 →"}
        </button>
        <button onClick={() => setShowImport(v => !v)} className="text-[12px] text-[#3B82F6] hover:underline">
          导入学生
        </button>
        {loading && <IconLoader2 size={13} className="animate-spin text-[#6B7280]" />}
      </div>

      {showImport && (
        <form onSubmit={handleImport} className="mt-2">
          <p className="text-[11px] text-[#6B7280] mb-1">
            每行一名学生：<span className="font-mono">用户名 姓名 行政班</span>（行政班可不填）。
            用户名为 3–30 位字母、数字或下划线，例如 <span className="font-mono">zhangsan 张三 高二3班</span>
          </p>
          <textarea
            value={lines}
            onChange={e => setLines(e.target.value)}
            rows={6}
            placeholder={"zhangsan 张三 高二3班\nlisi 李四 高二5班"}
            className="w-full text-[13px] font-mono border border-[#E5E7EB] rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
          />
          <button type="submit" disabled={importing}
            className="mt-1 text-[13px] px-3 py-1.5 bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50">
            {importing ? "导入中…" : "导入"}
          </button>
        </form>
      )}

      {error && <p className="text-[12px] text-[#EF4444] mt-2">{error}</p>}

      {created.length > 0 && (
        <div className="mt-3 rounded-lg border border-[#F59E0B] bg-[#FFFBEB] p-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[12px] font-semibold text-[#92400E]">
              账号密码只显示这一次，请复制后发给学生
            </p>
            <button onClick={copyCredentials} className="text-[12px] px-2 py-0.5 rounded bg-[#F59E0B] text-white hover:bg-[#D97706]">
              {copied ? "已复制" : "复制全部"}
            </button>
          </div>
          <pre className="text-[12px] font-mono text-[#111827] whitespace-pre-wrap">{credentialText(created)}</pre>
        </div>
      )}

      {skipped.length > 0 && (
        <div className="mt-2 text-[12px] text-[#B91C1C]">
          <p className="font-semibold">以下 {skipped.length} 行未导入：</p>
          {skipped.map((s, i) => (
            <p key={i}><span className="font-mono">{s.line}</span> — {s.reason}</p>
          ))}
        </div>
      )}

      {students && (
        <div className="mt-2 space-y-1">
          {students.length === 0 ? (
            <p className="text-[12px] text-[#9CA3AF]">暂无学生，点「导入学生」添加</p>
          ) : (
            students.map(student => editingId === student.id ? (
              <div key={student.id} className="py-2 px-2 -mx-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                <div className="flex flex-wrap gap-2">
                  {([["name", "姓名", "w-[110px]"], ["username", "用户名（登录用）", "w-[150px] font-mono"],
                     ["original_class", "行政班（可不填）", "w-[130px]"]] as const).map(([key, label, cls]) => (
                    <label key={key} className="text-[11px] text-[#6B7280]">
                      {label}
                      <input
                        value={editForm[key]}
                        onChange={e => setEditForm(f => ({ ...f, [key]: e.target.value }))}
                        className={`block mt-0.5 text-[13px] text-[#111827] border border-[#D1D5DB] rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8] ${cls}`}
                      />
                    </label>
                  ))}
                </div>
                {editError && <p className="text-[12px] text-[#EF4444] mt-1">{editError}</p>}
                <div className="flex gap-2 mt-2">
                  <button onClick={() => saveEdit(student)} disabled={savingEdit}
                    className="text-[12px] px-3 py-1 rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50">
                    {savingEdit ? "保存中…" : "保存"}
                  </button>
                  <button onClick={() => setEditingId(null)}
                    className="text-[12px] px-3 py-1 rounded-md border border-[#D1D5DB] bg-white text-[#6B7280] hover:bg-[#F3F4F6]">
                    取消
                  </button>
                </div>
              </div>
            ) : (
              <div key={student.id} className="flex items-center justify-between py-1 gap-2">
                <span className="text-[13px] text-[#374151]">
                  {student.name}
                  <span className="text-[11px] text-[#9CA3AF] font-mono ml-2">{student.username}</span>
                  {student.original_class && <span className="text-[11px] text-[#9CA3AF] ml-2">{student.original_class}</span>}
                </span>
                <span className="flex items-center gap-2">
                  <button onClick={() => startEdit(student)}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]">
                    编辑
                  </button>
                  <button onClick={() => handleReset(student)}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]">
                    重置密码
                  </button>
                  <button
                    onClick={() => toggleVisibility(student)}
                    title="能力档案是否公开"
                    className={`text-[11px] px-2 py-0.5 rounded-full transition-colors ${
                      student.profile_public ? "bg-[#D1FAE5] text-[#065F46]" : "bg-[#F3F4F6] text-[#6B7280]"
                    }`}
                  >
                    {student.profile_public ? "档案公开" : "档案私密"}
                  </button>
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
