export interface ProjectSummary {
  id: string
  title: string | null
  current_stage: number
  status: string
  created_at: string
}

export interface Member {
  id: string
  name: string
  role: string
}

export interface ProjectDetail {
  id: string
  title: string | null
  current_stage: number
  status: string
  invite_code: string | null
  created_at: string
  members: Member[]
  stage_statuses?: Record<string, string>
}

export interface StageAccess {
  allowed: boolean
  hint: string | null
  stage_mode: string
}

export interface StageData {
  id: string
  stage_number: number
  stage_name: string
  content: Record<string, unknown>
  revision_count: number
  status: string
  teacher_comment: string | null
  access?: StageAccess
}

export interface VersionInfo {
  id: string
  version_num: number
  content: Record<string, unknown>
  change_reason: string | null
  created_at: string
}

export interface TimelineEntry {
  id: string
  stage_number: number
  entry_type: string
  content: string
  metadata_: Record<string, unknown>
  created_by: string | null
  created_at: string
}

export interface TeacherProjectSummary {
  id: string
  title: string | null
  status: string
  current_stage: number
  members: { name: string; original_class: string | null; role: string }[]
  stages: { stage_number: number; stage_name: string; status: string; revision_count: number }[]
  submitted_count: number
  approved_count: number
  days_stalled: number
  last_ai_snippet: string | null
}

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "/api"

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  })
  if (!res.ok) {
    // Session expired → bounce to login, so pages don't silently show blank.
    // Skip for the login call (401 there means bad credentials,
    // handled inline) and don't loop if we're already on /login.
    const isAuthAction =
      path.startsWith("/auth/login") || path.startsWith("/auth/change-password")
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !isAuthAction &&
      window.location.pathname !== "/login"
    ) {
      window.location.href = "/login"
    }
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { detail?: string }).detail ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  auth: {
    login: (body: { username: string; password: string }) =>
      request<{ role: string; username: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    me: () => request<{ role: string; username: string; email: string | null; name: string; school: string | null; grade: string | null; profile_public: boolean }>("/auth/me"),
    changePassword: (old_password: string, new_password: string) =>
      request<{ ok: boolean }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ old_password, new_password }),
      }),
    logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  },
  projects: {
    list: () => request<{ projects: ProjectSummary[] }>("/projects"),
    create: (title: string) => request<ProjectDetail>("/projects", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
    get: (id: string) => request<ProjectDetail>("/projects/" + id),
    join: (inviteCode: string) =>
      request<{ project_id: string; title: string }>("/projects/join", {
        method: "POST",
        body: JSON.stringify({ invite_code: inviteCode }),
      }),
  },
  stages: {
    get: (projectId: string, stageNum: number) =>
      request<StageData>(`/projects/${projectId}/stages/${stageNum}`),
    updateContent: (projectId: string, stageNum: number, content: Record<string, unknown>, changeReason?: string) =>
      request<{ ok: boolean }>(`/projects/${projectId}/stages/${stageNum}/content`, {
        method: "PUT",
        body: JSON.stringify({ content, change_reason: changeReason }),
      }),
    submit: (projectId: string, stageNum: number) =>
      request<{ ok: boolean }>(`/projects/${projectId}/stages/${stageNum}/submit`, {
        method: "POST",
      }),
    listVersions: (projectId: string, stageNum: number) =>
      request<VersionInfo[]>(`/projects/${projectId}/stages/${stageNum}/versions`),
    getVersion: (projectId: string, stageNum: number, versionNum: number) =>
      request<VersionInfo>(`/projects/${projectId}/stages/${stageNum}/versions/${versionNum}`),
  },
  timeline: {
    list: (projectId: string, stageNum?: number) =>
      request<TimelineEntry[]>(`/projects/${projectId}/timeline${stageNum !== undefined ? `?stage=${stageNum}` : ""}`),
    iteration: (projectId: string) =>
      request<TimelineEntry[]>(`/projects/${projectId}/timeline/iteration`),
    recordFailure: (projectId: string, stageNum: number, content: string, aiMessage?: string) =>
      request<{ id: string }>(`/projects/${projectId}/timeline/failure`, {
        method: "POST",
        body: JSON.stringify({ stage_number: stageNum, content, ai_message: aiMessage }),
      }),
  },
  teacher: {
    projects: () => request<TeacherProjectSummary[]>("/teacher/projects"),
    approve: (projectId: string, stageNum: number, scores?: { dim1_score: number; dim2_score: number }) =>
      request<{ ok: boolean }>(`/projects/${projectId}/stages/${stageNum}/approve`, {
        method: "POST",
        body: JSON.stringify(scores ?? { dim1_score: 3, dim2_score: 3 }),
      }),
    reject: (projectId: string, stageNum: number, comment: string) =>
      request<{ ok: boolean }>(`/projects/${projectId}/stages/${stageNum}/reject`, {
        method: "POST",
        body: JSON.stringify({ comment }),
      }),
    classStudents: (classId: string) =>
      request<{ id: string; username: string; name: string; original_class: string | null; profile_public: boolean }[]>(`/teacher/classes/${classId}/students`),
    students: {
      import: (classId: string, lines: string) =>
        request<{
          created: { username: string; name: string; password: string }[]
          skipped: { line: string; reason: string }[]
        }>(`/teacher/classes/${classId}/students/import`, {
          method: "POST",
          body: JSON.stringify({ lines }),
        }),
      resetPassword: (userId: string) =>
        request<{ username: string; password: string }>(`/teacher/students/${userId}/reset-password`, {
          method: "POST",
        }),
      update: (userId: string, data: { name: string; username: string; original_class: string }) =>
        request<{ id: string; username: string; name: string; original_class: string | null }>(`/teacher/students/${userId}`, {
          method: "PATCH",
          body: JSON.stringify(data),
        }),
      setVisibility: (userId: string, profilePublic: boolean) =>
        request<{ ok: boolean }>(`/teacher/students/${userId}/visibility`, {
          method: "PATCH",
          body: JSON.stringify({ profile_public: profilePublic }),
        }),
    },
    classes: {
      list: () => request<{ id: string; name: string; school: string | null; stage_mode: string; invite_code: string | null; created_at: string }[]>("/teacher/classes"),
      create: (name: string, school?: string) =>
        request<{ id: string; name: string; school: string | null; stage_mode: string; invite_code: string | null; created_at: string }>("/teacher/classes", {
          method: "POST",
          body: JSON.stringify({ name, school }),
        }),
      updateSettings: (classId: string, stage_mode: string) =>
        request<{ ok: boolean }>(`/teacher/classes/${classId}/settings`, {
          method: "PATCH",
          body: JSON.stringify({ stage_mode }),
        }),
    },
  },
  ability: {
    me: () => request<{
      hands_on: number; logical: number; research: number;
      collaboration: number; resilience: number; presentation: number;
      project_count: number; revision_count: number;
    }>("/ability/me"),
    history: () => request<{
      recorded_at: string | null
      hands_on: number; logical: number; research: number
      collaboration: number; resilience: number; presentation: number
      project_count: number; revision_count: number
      trigger_stage: number | null
    }[]>("/ability/history"),
  },
  certificate: {
    issue: (projectId: string, comment?: string) =>
      request<{ hash: string; signed_at: string }>(`/projects/${projectId}/certificate`, {
        method: "POST",
        body: JSON.stringify({ comment: comment ?? null }),
      }),
    verify: (hash: string) => request<{
      valid: boolean
      project_title: string | null
      student_name: string | null
      student_school: string | null
      signer_name: string | null
      signer_role: string | null
      signer_org: string | null
      comment: string | null
      signed_at: string | null
      hash: string
    }>(`/certificate/${hash}`),
  },
  profile: {
    get: (username: string) => request<{
      username: string; school: string | null; grade: string | null;
      ability: {
        hands_on: number; logical: number; research: number;
        collaboration: number; resilience: number; presentation: number;
        project_count: number; revision_count: number;
      };
      projects: { id: string; title: string | null }[];
    }>(`/profile/${encodeURIComponent(username)}`),
  },
  templates: {
    list: (subject?: string, difficulty?: string) => {
      const qs = new URLSearchParams()
      if (subject) qs.set("subject", subject)
      if (difficulty) qs.set("difficulty", difficulty)
      const q = qs.toString()
      return request<{ id: string; title: string; subject: string; difficulty: string; description: string }[]>(
        `/templates${q ? `?${q}` : ""}`
      )
    },
    use: (templateId: string) =>
      request<{ project_id: string }>(`/templates/${templateId}/use`, { method: "POST" }),
  },
  badges: {
    me: () => request<{ key: string; name: string; description: string; earned: boolean; progress: string }[]>("/badges/me"),
  },
  learning: {
    list: () => request<{
      key: string; title: string; stage_hint: number[]; summary: string;
      section_count: number; quiz_count: number; completed: boolean; score: number | null
    }[]>("/learning/modules"),
    get: (key: string) => request<{
      key: string; title: string; stage_hint: number[]; summary: string;
      sections: { heading: string; body: string }[];
      quiz: { q: string; options: string[] }[];
      completed: boolean; score: number | null
    }>(`/learning/modules/${key}`),
    complete: (key: string, answers: number[]) => request<{
      correct: number; total: number; score: number; passed: boolean; correct_answers: number[]
    }>(`/learning/modules/${key}/complete`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  },
  export: {
    iterationReport: (projectId: string) => `${BASE}/projects/${projectId}/export/iteration-report`,
  },
  files: {
    upload: (projectId: string, stageNum: number, file: File) => {
      const form = new FormData()
      form.append("file", file)
      return fetch(`${BASE}/projects/${projectId}/files?stage_number=${stageNum}`, {
        method: "POST",
        credentials: "include",
        body: form,
      }).then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error((err as { detail?: string }).detail ?? `HTTP ${res.status}`)
        }
        return res.json() as Promise<{ id: string; original_name: string; file_type: string; stage_number: number; uploaded_at: string }>
      })
    },
    list: (projectId: string, stageNum?: number) =>
      request<{ id: string; original_name: string; file_type: string; stage_number: number; uploaded_at: string }[]>(
        `/projects/${projectId}/files${stageNum !== undefined ? `?stage_number=${stageNum}` : ""}`
      ),
    download: (fileId: string) => `${BASE}/files/${fileId}`,
  },
}
