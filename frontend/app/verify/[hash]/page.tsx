"use client"

import { useEffect, useState, use } from "react"
import { notFound } from "next/navigation"
import { api } from "@/lib/api"

type CertData = Awaited<ReturnType<typeof api.certificate.verify>>

function formatDate(iso: string | null): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (isNaN(d.getTime())) return "—"
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function signerRoleLabel(role: string | null): string {
  if (!role) return "—"
  return role === "teacher" ? "指导老师" : role
}

export default function VerifyPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = use(params)
  const [cert, setCert] = useState<CertData | null>(null)
  const [notFound404, setNotFound404] = useState(false)

  useEffect(() => {
    api.certificate.verify(hash).then(setCert).catch(() => setNotFound404(true))
  }, [hash])

  if (notFound404) notFound()

  if (!cert) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <p className="text-[#6B7280] text-sm">验证中…</p>
      </div>
    )
  }

  const rows: [string, string | null][] = [
    ["学生姓名", cert.student_name],
    ["学校", cert.student_school],
    ["项目", cert.project_title],
    ["颁发人", cert.signer_name ? `${cert.signer_name} · ${signerRoleLabel(cert.signer_role)}` : null],
    ["机构", cert.signer_org],
    ["颁发日期", cert.signed_at ? formatDate(cert.signed_at) : null],
  ]
  if (cert.comment) rows.push(["备注", cert.comment])

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-8">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-8 text-center">
          {/* Valid pill */}
          <div className="flex justify-center mb-6">
            <span className="px-4 py-1 bg-[#D1FAE5] text-[#065F46] text-[12px] rounded-full font-medium">
              ✓ 证书有效
            </span>
          </div>

          {/* Title */}
          <h1 className="text-[20px] font-bold text-[#111827] mb-6">
            SciQuest 科创能力认证证书
          </h1>

          {/* Body rows */}
          <div className="text-left space-y-3 mb-6">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4 pb-3 border-b border-[#F3F4F6] last:border-0">
                <span className="text-[13px] text-[#6B7280] flex-shrink-0">{label}</span>
                <span className="text-[13px] text-[#111827] text-right">{value ?? "—"}</span>
              </div>
            ))}
          </div>

          {/* Hash */}
          <p className="font-mono text-[11px] text-[#9CA3AF] mb-4">
            证书编号：{hash.slice(0, 16)}…
          </p>

          {/* Footer badge */}
          <div className="pt-4 border-t border-[#E5E7EB]">
            <span className="text-[12px] text-[#6B7280]">由 SciQuest 科创平台颁发并验证</span>
          </div>
        </div>
      </div>
    </div>
  )
}
