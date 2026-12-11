import type {
  PlanPhaseTemplate,
  SubjectTemplateParameter,
} from "@/lib/schemas/template";

export interface OwnerProfileRow {
  id: boolean;
  user_id: string;
  email: string;
  created_at: string;
}

export interface SubjectTemplateRow {
  id: string;
  owner_id: string;
  code: string;
  name: string;
  description: string | null;
  parameters: SubjectTemplateParameter[];
  default_phases: PlanPhaseTemplate[];
  created_at: string;
  updated_at: string;
}

export interface StudentRow {
  id: string;
  owner_id: string;
  student_code: string;
  full_name: string;
  target_level: string | null;
  start_date: string;
  end_date: string | null;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubjectRow {
  id: string;
  owner_id: string;
  student_id: string;
  template_id: string | null;
  code: string;
  name: string;
  custom_parameters: SubjectTemplateParameter[];
  current_phase_index: number;
  status: "active" | "paused" | "completed";
  created_at: string;
  updated_at: string;
}

export interface PlanRow {
  id: string;
  owner_id: string;
  subject_id: string;
  title: string;
  start_date: string;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlanPhaseRow {
  id: string;
  owner_id: string;
  plan_id: string;
  phase_number: number;
  name: string;
  start_date: string;
  end_date: string;
  sessions_per_week: number;
  delivery_mode: "offline" | "online" | "hybrid";
  expected_vocab: string | null;
  expected_grammar: string | null;
  expected_skills: string | null;
  expected_assessment: string | null;
  expected_metrics: Record<string, unknown>;
  status: "on_track" | "delayed" | "completed";
  created_at: string;
  updated_at: string;
}

export interface SessionRow {
  id: string;
  owner_id: string;
  student_id: string;
  session_number: number;
  session_type: "intake" | "regular" | "review";
  session_date: string;
  phase_number: number | null;
  week_number: number | null;
  duration_minutes: number;
  delivery_mode: "offline" | "online";
  meeting_url: string | null;
  status: "scheduled" | "in_progress" | "completed" | "cancelled";
  zalo_summary: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportRow {
  id: string;
  owner_id: string;
  student_id: string;
  phase_number: number;
  period_label: string;
  include_subject_codes: string[];
  status: "draft" | "finalized";
  content: Record<string, unknown>;
  zalo_summary: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionSubjectRow {
  session_id: string;
  subject_id: string;
  owner_id: string;
  created_at: string;
}

export type NoteCategory =
  | "general"
  | "listening"
  | "speaking"
  | "reading"
  | "writing"
  | "vocab"
  | "grammar"
  | "aeas"
  | "homework";

export interface NoteRow {
  id: string;
  owner_id: string;
  session_id: string;
  student_id: string;
  subject_id: string | null;
  category: NoteCategory;
  content: string;
  created_at: string;
  updated_at: string;
}

export type SubmissionType = "image" | "pdf" | "text" | "audio";

export interface SubmissionRow {
  id: string;
  owner_id: string;
  session_id: string;
  student_id: string;
  subject_id: string | null;
  title: string;
  submission_type: SubmissionType;
  text_content: string | null;
  storage_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  created_at: string;
  updated_at: string;
}

export interface AssessmentRow {
  id: string;
  owner_id: string;
  session_id: string;
  student_id: string;
  subject_id: string;
  is_intake: boolean;
  status: "draft" | "approved";
  source: "manual" | "ai_draft";
  metrics: Record<string, unknown>;
  evidence: Record<string, unknown>;
  summary: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}
