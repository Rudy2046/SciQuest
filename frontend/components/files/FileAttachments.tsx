"use client"

import { useEffect, useRef, useState } from "react"
import { api } from "@/lib/api"
import { IconPaperclip, IconUpload, IconFile, IconPhoto, IconFileTypePdf } from "@tabler/icons-react"

interface FileInfo {
  id: string
  original_name: string
  file_type: string
  stage_number: number
  uploaded_at: string
}

interface FileAttachmentsProps {
  projectId: string
  stageNumber: number
}

function FileIcon({ fileType }: { fileType: string }) {
  if (fileType.startsWith("image/")) return <IconPhoto size={14} className="text-[#1D4ED8]" />
  if (fileType === "application/pdf") return <IconFileTypePdf size={14} className="text-[#EF4444]" />
  return <IconFile size={14} className="text-[#6B7280]" />
}

export function FileAttachments({ projectId, stageNumber }: FileAttachmentsProps) {
  const [files, setFiles] = useState<FileInfo[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  async function loadFiles() {
    try {
      const result = await api.files.list(projectId, stageNumber)
      setFiles(result)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadFiles()
  }, [projectId, stageNumber])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError("")
    try {
      await api.files.upload(projectId, stageNumber, file)
      await loadFiles()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "上传失败")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="mt-3 pt-3 border-t border-[#F3F4F6]">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-medium text-[#6B7280] flex items-center gap-1">
          <IconPaperclip size={12} />
          附件（{files.length}）
        </span>
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="text-[11px] text-[#1D4ED8] hover:text-[#1E40AF] flex items-center gap-0.5 disabled:opacity-50"
        >
          <IconUpload size={12} />
          {uploading ? "上传中…" : "上传文件"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.pdf,.txt,.mp4"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {error && <p className="text-[11px] text-[#EF4444] mb-1">{error}</p>}

      {files.length > 0 && (
        <div className="flex flex-col gap-1">
          {files.map((f) => (
            <a
              key={f.id}
              href={api.files.download(f.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[11px] text-[#374151] hover:text-[#1D4ED8] group"
            >
              <FileIcon fileType={f.file_type} />
              <span className="truncate flex-1">{f.original_name}</span>
              <span className="text-[#9CA3AF] flex-shrink-0">
                {new Date(f.uploaded_at).toLocaleDateString("zh-CN")}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
