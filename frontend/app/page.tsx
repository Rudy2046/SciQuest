"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api"

// Entry point: send signed-in users to their home page, everyone else to login.
export default function Home() {
  const router = useRouter()

  useEffect(() => {
    api.auth.me()
      .then((user) => router.replace(user.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard"))
      .catch(() => router.replace("/login"))
  }, [router])

  return null
}
