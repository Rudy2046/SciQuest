"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function LoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const user = await api.auth.login({ username, password })
      router.push(user.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "登录失败，请重试")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-6">
          <span className="text-2xl font-semibold text-[#111827]">
            Sci<span className="text-[#1D4ED8]">Quest</span>
          </span>
          <p className="text-sm text-[#9CA3AF] mt-1">少年科创院</p>
        </div>

        <Card className="shadow-sm border-[#E5E7EB]">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-lg font-semibold text-[#111827]">登录</CardTitle>
            <CardDescription className="text-[#9CA3AF] text-sm">
              登录你的科创账号
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="username" className="text-sm text-[#374151]">用户名或邮箱</Label>
                <Input
                  id="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="border-[#D1D5DB] focus-visible:ring-[#1D4ED8]"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-sm text-[#374151]">密码</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="border-[#D1D5DB] focus-visible:ring-[#1D4ED8]"
                  required
                />
              </div>
              {error && (
                <p className="text-sm text-[#EF4444]">{error}</p>
              )}
            </CardContent>
            <CardFooter className="flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white"
                disabled={loading}
              >
                {loading ? "登录中…" : "登录"}
              </Button>
              <p className="text-sm text-[#6B7280] text-center">
                账号由指导老师统一发放，忘记密码请联系老师重置
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  )
}
