"use client"

interface Props {
  value: number
  onChange: (v: number) => void
  label: string
}

export default function StarRating({ value, onChange, label }: Props) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[12px] text-[#6B7280] w-20 shrink-0">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className={`text-lg ${star <= value ? "text-[#F59E0B]" : "text-[#D1D5DB]"}`}
          >
            ★
          </button>
        ))}
      </div>
      <span className="text-[11px] text-[#9CA3AF]">{value}/5</span>
    </div>
  )
}
