"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { IconArrowLeft, IconLoader2 } from "@tabler/icons-react"
import { api } from "@/lib/api"

interface AccountUser {
  name: string
  username: string
  email: string | null
  role: string
  school: string | null
  grade: string | null
}

const ROLE_LABELS: Record<string, string> = {
  student: "学生",
  teacher: "教师",
}

export default function AccountPage() {
  const router = useRouter()
  const [user, setUser] = useState<AccountUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    api.auth.me()
      .then((data) => setUser({
        name: data.name,
        username: data.username,
        email: data.email,
        role: data.role,
        school: data.school,
        grade: data.grade,
      }))
      .catch(() => router.push("/login"))
      .finally(() => setLoading(false))
  }, [router])

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await api.auth.logout()
      router.push("/login")
    } catch {
      setLoggingOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-8">
      <div className="max-w-xl mx-auto">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#111827] mb-6"
        >
          <IconArrowLeft size={15} /> 返回
        </button>

        {loading ? (
          <div className="flex items-center justify-center h-48 text-[#9CA3AF] text-sm gap-2">
            <IconLoader2 size={16} className="animate-spin" /> 加载中…
          </div>
        ) : user ? (
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-full bg-[#1E40AF] text-white flex items-center justify-center text-xl font-semibold flex-shrink-0">
                {user.name.charAt(0)}
              </div>
              <div>
                <div className="text-lg font-bold text-[#111827]">{user.name}</div>
                <span className="inline-block mt-1 text-[11px] px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E40AF]">
                  {ROLE_LABELS[user.role] ?? user.role}
                </span>
              </div>
            </div>

            <div className="divide-y divide-[#E5E7EB] border-t border-[#E5E7EB]">
              <InfoRow label="用户名" value={user.username} />
              {user.email && <InfoRow label="邮箱" value={user.email} />}
              <InfoRow label="学校" value={user.school || "—"} />
              <InfoRow label="年级" value={user.grade || "—"} />
            </div>

            <ChangePasswordForm />

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-6 w-full h-9 rounded-md bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-60 text-white text-sm font-medium"
            >
              {loggingOut ? "退出中…" : "退出登录"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-sm text-[#6B7280]">{label}</span>
      <span className="text-sm text-[#111827]">{value}</span>
    </div>
  )
}

function ChangePasswordForm() {
  const [oldPassword, setOldPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword.length < 6) return setMessage({ ok: false, text: "新密码至少 6 位" })
    if (newPassword !== confirm) return setMessage({ ok: false, text: "两次输入的新密码不一致" })
    setSaving(true)
    setMessage(null)
    try {
      await api.auth.changePassword(oldPassword, newPassword)
      setOldPassword("")
      setNewPassword("")
      setConfirm("")
      setMessage({ ok: true, text: "密码已修改" })
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "修改失败" })
    } finally {
      setSaving(false)
    }
  }

  const inputCls = "w-full h-9 px-3 rounded-md border border-[#D1D5DB] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-2">
      <div className="text-sm font-semibold text-[#111827] mb-1">修改密码</div>
      <input type="password" placeholder="原密码" autoComplete="current-password" value={oldPassword}
        onChange={(e) => setOldPassword(e.target.value)} className={inputCls} required />
      <input type="password" placeholder="新密码（至少 6 位）" autoComplete="new-password" value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)} className={inputCls} required />
      <input type="password" placeholder="再次输入新密码" autoComplete="new-password" value={confirm}
        onChange={(e) => setConfirm(e.target.value)} className={inputCls} required />
      {message && <p className={`text-sm ${message.ok ? "text-[#10B981]" : "text-[#EF4444]"}`}>{message.text}</p>}
      <button type="submit" disabled={saving}
        className="w-full h-9 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-medium">
        {saving ? "保存中…" : "修改密码"}
      </button>
    </form>
  )
}
