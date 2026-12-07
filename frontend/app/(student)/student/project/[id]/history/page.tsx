"use client"

import { use } from "react"
import { IterationView } from "@/components/timeline/IterationView"
import { Timeline } from "@/components/timeline/Timeline"
import { IconArrowLeft } from "@tabler/icons-react"
import Link from "next/link"
import { useState } from "react"

export default function ProjectHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const [activeTab, setActiveTab] = useState<"spiral" | "timeline">("spiral")

  return (
    <div className="min-h-screen bg-[#F3F4F6] p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <Link
            href={`/student/project/${projectId}`}
            className="flex items-center gap-1 text-[13px] text-[#6B7280] hover:text-[#111827]"
          >
            <IconArrowLeft size={16} />
            返回项目
          </Link>
          <span className="text-[#D1D5DB]">/</span>
          <span className="text-[13px] font-semibold text-[#111827]">思考轨迹</span>
        </div>

        {/* Tab switcher */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden mb-4">
          <div className="flex border-b border-[#E5E7EB]">
            <button
              onClick={() => setActiveTab("spiral")}
              className={`px-5 py-2.5 text-[13px] font-medium transition-colors ${
                activeTab === "spiral"
                  ? "text-[#1D4ED8] border-b-2 border-[#1D4ED8] -mb-px bg-white"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              螺旋迭代图
            </button>
            <button
              onClick={() => setActiveTab("timeline")}
              className={`px-5 py-2.5 text-[13px] font-medium transition-colors ${
                activeTab === "timeline"
                  ? "text-[#1D4ED8] border-b-2 border-[#1D4ED8] -mb-px bg-white"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              完整轨迹
            </button>
          </div>

          <div className="p-4">
            {activeTab === "spiral" ? (
              <>
                <p className="text-[12px] text-[#6B7280] mb-4">
                  每个点代表一次操作，黄色虚线弧代表跨步跳转。点击任意点查看详情。
                </p>
                <IterationView projectId={projectId} />
              </>
            ) : (
              <Timeline projectId={projectId} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
