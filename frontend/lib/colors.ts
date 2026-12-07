// Project color tokens — sourced from design mockups (sciquest_student_page.html + sciquest_teacher_dashboard.html)
export const colors = {
  // Brand
  primary:       "#1D4ED8",  // main blue
  primaryLight:  "#DBEAFE",  // blue-100 bg
  primaryBg:     "#EFF6FF",  // active nav bg

  // Status
  done:          "#10B981",  // green — completed
  doneBg:        "#D1FAE5",  // green-100 bg
  active:        "#1D4ED8",  // blue — in progress
  warning:       "#F59E0B",  // orange — stalled 3-5 days
  warningBg:     "#FEF3C7",  // orange-100 bg
  danger:        "#EF4444",  // red — stalled 7+ days
  dangerBg:      "#FEE2E2",  // red-100 bg

  // Timeline entry types (timeline_entries.entry_type)
  studentInput:  "#DBEAFE",  // student_input
  aiResponse:    "#F3F4F6",  // ai_response
  stageSubmit:   "#D1FAE5",  // stage_submit
  stageRevision: "#FEF3C7",  // stage_revision
  teacherComment:"#FEF3C7",  // teacher_comment
  failureRecord: "#FEE2E2",  // failure_record
  bugFix:        "#EDE9FE",  // bug_fix
  reflection:    "#CFFAFE",  // reflection

  // Neutral
  bg:            "#F3F4F6",  // page background
  surface:       "#FFFFFF",  // card/panel
  border:        "#E5E7EB",  // dividers
  textPrimary:   "#111827",
  textSecondary: "#6B7280",
  textMuted:     "#9CA3AF",

  // Teacher sidebar (dark)
  sidebarDark:        "#111827",
  sidebarDarkNav:     "#1F2937",
  sidebarDarkActive:  "#1E3A5F",
} as const
