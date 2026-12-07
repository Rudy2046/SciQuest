"use client"

import { use, useState } from "react"
import { VersionDiff } from "@/components/history/VersionDiff"
import { IconArrowLeft } from "@tabler/icons-react"
import Link from "next/link"

const STAGE_NAMES: Record<number, string> = {
  1: "问题发现", 2: "深入理解", 3: "探索方案",
  4: "方案设计", 5: "动手实践", 6: "测试评估", 7: "展示交流",
}

export default function VersionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const [selectedStage, setSelectedStage] = useState(1)

  return (
    <div className="min-h-screen bg-[#F3F4F6] p-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <Link
            href={`/student/project/${projectId}`}
            className="flex items-center gap-1 text-[13px] text-[#6B7280] hover:text-[#111827]"
          >
            <IconArrowLeft size={16} />
            返回项目
          </Link>
          <span className="text-[#D1D5DB]">/</span>
          <span className="text-[13px] font-semibold text-[#111827]">版本对比</span>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          {/* Stage selector */}
          <div className="flex gap-2 flex-wrap mb-4">
            {Object.entries(STAGE_NAMES).map(([num, name]) => (
              <button
                key={num}
                onClick={() => setSelectedStage(Number(num))}
                className={`text-[12px] px-3 py-1 rounded-full border transition-colors ${
                  selectedStage === Number(num)
                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                    : "border-[#E5E7EB] text-[#6B7280] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                }`}
              >
                {num}. {name}
              </button>
            ))}
          </div>

          <VersionDiff
            projectId={projectId}
            stageNumber={selectedStage}
            stageName={STAGE_NAMES[selectedStage]}
          />
        </div>
      </div>
    </div>
  )
}
