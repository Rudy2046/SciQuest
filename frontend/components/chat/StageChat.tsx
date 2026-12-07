"use client"

import { useState, useEffect, useRef } from "react"
import { IconSend, IconAlertTriangle } from "@tabler/icons-react"
import { api, type TimelineEntry } from "@/lib/api"

interface Message {
  role: "user" | "assistant"
  content: string
  streaming?: boolean
}

interface StageChatProps {
  projectId: string
  stageNumber: number
}

export function StageChat({ projectId, stageNumber }: StageChatProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)
  const [failureDialogFor, setFailureDialogFor] = useState<number | null>(null)
  const [failureText, setFailureText] = useState("")
  const [failureSaving, setFailureSaving] = useState(false)
  const [failureError, setFailureError] = useState("")
  const [failureSaved, setFailureSaved] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Load history on mount / stage change
  useEffect(() => {
    setMessages([])
    fetch(`/api/projects/${projectId}/timeline?stage=${stageNumber}`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((entries: TimelineEntry[]) => {
        const chatEntries = entries.filter(
          (e) => e.entry_type === "student_input" || e.entry_type === "ai_response"
        )
        setMessages(
          chatEntries.map((e) => ({
            role: e.entry_type === "student_input" ? "user" : "assistant",
            content: e.content,
          }))
        )
      })
      .catch(console.error)
  }, [projectId, stageNumber])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  async function sendMessage() {
    if (!input.trim() || sending) return
    const text = input.trim()
    setInput("")
    setSending(true)

    setMessages((prev) => [...prev, { role: "user", content: text }])

    // Add streaming placeholder
    setMessages((prev) => [...prev, { role: "assistant", content: "", streaming: true }])

    try {
      const res = await fetch(`/api/projects/${projectId}/chat`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: stageNumber, message: text }),
      })

      if (!res.ok || !res.body) throw new Error("Stream failed")

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue
          const payload = line.slice(6)
          if (payload === "[DONE]") {
            setMessages((prev) =>
              prev.map((m, i) =>
                i === prev.length - 1 ? { ...m, streaming: false } : m
              )
            )
            break
          }
          try {
            const { token } = JSON.parse(payload) as { token?: string }
            if (token) {
              setMessages((prev) =>
                prev.map((m, i) =>
                  i === prev.length - 1 ? { ...m, content: m.content + token } : m
                )
              )
            }
          } catch {}
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m, i) =>
          i === prev.length - 1
            ? { ...m, content: "（连接失败，请重试）", streaming: false }
            : m
        )
      )
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl flex flex-col overflow-hidden h-full min-h-[400px]">
      {/* Header */}
      <div className="px-3.5 py-3 border-b border-[#E5E7EB] flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-[#1D4ED8] flex items-center justify-center text-white text-[10px] font-semibold">
          AI
        </div>
        <span className="text-[13px] font-semibold text-[#111827]">AI 教练</span>
        <span className="text-[11px] text-[#10B981] ml-auto">在线</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
        {messages.length === 0 && (
          <p className="text-[12px] text-[#9CA3AF] text-center mt-4">
            和 AI 教练聊聊你的想法，开始这一步吧！
          </p>
        )}
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex gap-2 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
            <div
              className={`w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-[9px] font-semibold mt-0.5 ${
                msg.role === "user"
                  ? "bg-[#DBEAFE] text-[#1E40AF]"
                  : "bg-[#1D4ED8] text-white"
              }`}
            >
              {msg.role === "user" ? "我" : "AI"}
            </div>
            <div className="flex flex-col gap-1 max-w-[80%]">
              <div
                className={`text-[12px] leading-relaxed rounded-lg px-2.5 py-2 ${
                  msg.role === "user"
                    ? "bg-[#EFF6FF] text-[#111827]"
                    : "bg-[#F3F4F6] text-[#111827]"
                }`}
              >
                {msg.content}
                {msg.streaming && (
                  <span className="inline-block w-1 h-3.5 bg-[#1D4ED8] animate-pulse ml-0.5 align-middle" />
                )}
              </div>
              {/* Failure record button — only on AI messages, not streaming */}
              {msg.role === "assistant" && !msg.streaming && (
                <button
                  onClick={() => setFailureDialogFor(idx)}
                  className="flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#EF4444] transition-colors w-fit"
                >
                  <IconAlertTriangle size={11} />
                  记一次失败
                </button>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {failureSaved && (
        <p className="px-3 py-1.5 text-[11px] text-[#10B981] border-t border-[#E5E7EB]">
          已记下这次失败，导出迭代报告时能看到
        </p>
      )}

      {/* Input */}
      <div className="border-t border-[#E5E7EB] p-2.5 flex gap-2 items-end">
        <textarea
          className="flex-1 text-[12px] border border-[#D1D5DB] rounded-md px-2.5 py-1.5 bg-[#F9FAFB] text-[#111827] resize-none outline-none focus:border-[#1D4ED8] focus:ring-0"
          rows={2}
          placeholder="说说你的想法… (Enter 发送, Shift+Enter 换行)"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={sending}
        />
        <button
          onClick={sendMessage}
          disabled={sending || !input.trim()}
          className="w-8 h-8 rounded-md bg-[#1D4ED8] text-white flex items-center justify-center disabled:opacity-50 flex-shrink-0"
        >
          <IconSend size={14} />
        </button>
      </div>

      {/* Failure record mini-dialog (inline, not a modal) */}
      {failureDialogFor !== null && (
        <div className="border-t border-[#E5E7EB] bg-[#FFF7F7] p-3">
          <p className="text-[12px] font-medium text-[#EF4444] mb-1.5">记一次失败：照这条回答试了，哪里没成功？</p>
          <textarea
            className="w-full text-[12px] border border-[#FCA5A5] rounded-md px-2.5 py-1.5 bg-white resize-none outline-none"
            rows={2}
            placeholder="简单描述失败了什么，之后可以补充修复记录"
            value={failureText}
            onChange={(e) => setFailureText(e.target.value)}
            autoFocus
          />
          {failureError && <p className="text-[11px] text-[#EF4444] mt-1">保存失败：{failureError}</p>}
          <div className="flex gap-2 mt-2 justify-end">
            <button
              onClick={() => { setFailureDialogFor(null); setFailureText(""); setFailureError("") }}
              className="text-[12px] text-[#6B7280] px-3 py-1 rounded border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]"
            >
              取消
            </button>
            <button
              onClick={async () => {
                if (failureDialogFor === null) return
                setFailureSaving(true)
                setFailureError("")
                try {
                  await api.timeline.recordFailure(
                    projectId, stageNumber, failureText.trim(), messages[failureDialogFor]?.content,
                  )
                  setFailureDialogFor(null)
                  setFailureText("")
                  setFailureSaved(true)
                  setTimeout(() => setFailureSaved(false), 3000)
                } catch (err) {
                  setFailureError(err instanceof Error ? err.message : "请稍后再试")
                } finally {
                  setFailureSaving(false)
                }
              }}
              disabled={failureSaving || !failureText.trim()}
              className="text-[12px] text-white px-3 py-1 rounded bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-50"
            >
              {failureSaving ? "保存中…" : "记录"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
