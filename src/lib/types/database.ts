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
  tuition_rate_vnd: number;
  tuition_billing_note: string | null;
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
  start_time: string | null;
  phase_number: number | null;
  week_number: number | null;
  duration_minutes: number;
  delivery_mode: "offline" | "online";
  meeting_url: string | null;
  status: "scheduled" | "in_progress" | "completed" | "cancelled";
  zalo_summary: string | null;
  agenda_state: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export type AssignmentStatus = "assigned" | "submitted" | "graded" | "missed";

export interface AssignmentRow {
  id: string;
  owner_id: string;
  student_id: string;
  subject_id: string | null;
  session_id: string | null;
  title: string;
  description: string | null;
  assigned_date: string;
  due_date: string | null;
  status: AssignmentStatus;
  submitted_at: string | null;
  score: number | null;
  max_score: number | null;
  feedback_note: string | null;
  created_at: string;
  updated_at: string;
}

export type ExamFileType = "pdf" | "image" | "audio";
export type ExamLabelStatus = "draft" | "approved";

export interface ExamRow {
  id: string;
  owner_id: string;
  title: string;
  file_type: ExamFileType;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  exam_type: string;
  skill: string;
  question_type: string | null;
  topic: string | null;
  cefr_level: string | null;
  duration_minutes: number | null;
  has_answer_key: boolean;
  notes: string | null;
  ai_suggested_labels: Record<string, unknown> | null;
  label_status: ExamLabelStatus;
  created_at: string;
  updated_at: string;
}

export interface ExamUsageRow {
  id: string;
  owner_id: string;
  exam_id: string;
  student_id: string;
  session_id: string | null;
  subject_id: string | null;
  assigned_date: string;
  status: "assigned" | "completed";
  score_correct: number | null;
  score_total: number | null;
  duration_minutes: number | null;
  result_note: string | null;
  synced_note_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface VocabCardRow {
  id: string;
  owner_id: string;
  student_id: string;
  subject_id: string | null;
  session_id: string | null;
  word: string;
  meaning_vi: string;
  part_of_speech: string | null;
  example_sentence: string | null;
  topic: string | null;
  cefr_level: string | null;
  fsrs_due: string;
  fsrs_stability: number;
  fsrs_difficulty: number;
  fsrs_elapsed_days: number;
  fsrs_scheduled_days: number;
  fsrs_learning_steps: number;
  fsrs_reps: number;
  fsrs_lapses: number;
  fsrs_state: number;
  fsrs_last_review: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklyScheduleSlotRow {
  id: string;
  owner_id: string;
  student_id: string | null;
  weekday: number;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  delivery_mode: "offline" | "online";
  is_active: boolean;
  notes: string | null;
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
  | "b1_prelim"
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

export type SubmissionSectionKind =
  | "vocabulary"
  | "grammar"
  | "writing"
  | "original";

export interface SubmissionRow {
  id: string;
  owner_id: string;
  session_id: string;
  student_id: string;
  subject_id: string | null;
  parent_submission_id: string | null;
  section_kind: SubmissionSectionKind | null;
  title: string;
  submission_type: SubmissionType;
  text_content: string | null;
  ocr_text: string | null;
  ai_analysis: Record<string, unknown> | null;
  teacher_feedback: string | null;
  page_numbers: number[] | null;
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

export type ErrorItemCategory =
  | "grammar"
  | "vocab"
  | "pronunciation"
  | "reading"
  | "listening"
  | "speaking"
  | "writing"
  | "b1_prelim"
  | "fluency";

export type ErrorItemStatus = "active" | "improving" | "resolved";

export interface ErrorItemRow {
  id: string;
  owner_id: string;
  student_id: string;
  subject_id: string | null;
  session_id: string | null;
  assessment_id: string | null;
  category: ErrorItemCategory;
  error_pattern: string;
  student_quote: string | null;
  correction: string | null;
  occurrence_count: number;
  status: ErrorItemStatus;
  last_seen_date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TextbookVocabExtractedItem {
  word: string;
  partOfSpeech: string;
  meaningVi: string;
  cefrLevel: string;
  exampleSentence: string;
  topic: string;
}

export interface TextbookVocabBatchRow {
  id: string;
  owner_id: string;
  student_id: string;
  subject_id: string | null;
  source_title: string;
  raw_excerpt: string | null;
  storage_path: string | null;
  status: "draft" | "approved";
  items: TextbookVocabExtractedItem[];
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export type TuitionPaymentStatus = "unpaid" | "partial" | "paid";

export interface TuitionPaymentRow {
  id: string;
  owner_id: string;
  student_id: string;
  period_label: string;
  sessions_count: number;
  amount_vnd: number;
  status: TuitionPaymentStatus;
  paid_date: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}
