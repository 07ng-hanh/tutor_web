"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckSquare, ShieldCheck, Sparkles } from "lucide-react";
import { generateSessionFeedbackDraftAction } from "@/app/actions/ai-feedback";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { AssessmentRow, SubjectRow } from "@/lib/types/database";

export function GenerateFeedbackCard({
  studentId,
  studentCode,
  sessionId,
  subjects,
  assessments,
  notesCount,
  ocrFilesCount,
  textSubmissionsCount,
  geminiConfigured,
}: {
  studentId: string;
  studentCode: string;
  sessionId: string;
  subjects: SubjectRow[];
  assessments: AssessmentRow[];
  notesCount: number;
  ocrFilesCount: number;
  textSubmissionsCount: number;
  geminiConfigured: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    subjects[0]?.id ?? ""
  );
  const [error, setError] = useState<string | null>(null);

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  function handleGenerate() {
    if (!selectedSubjectId) return;
    setError(null);
    startTransition(async () => {
      const res = await generateSessionFeedbackDraftAction({
        studentId,
        sessionId,
        subjectId: selectedSubjectId,
      });

      if (!res.ok) {
        setError(res.error ?? "Không sinh được bản nháp feedback.");
        return;
      }

      router.push(
        `/students/${studentId}/sessions/${sessionId}/review?subjectId=${selectedSubjectId}`
      );
      router.refresh();
    });
  }

  return (
    <Card className="border-primary/30">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" aria-hidden="true" />
            <CardTitle className="text-base">
              Sinh Feedback AI (Gemini) &amp; OCR bài làm
            </CardTitle>
          </div>
          <Badge variant="outline" className="gap-1">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
            Ẩn danh bằng <span translate="no">{studentCode}</span>
          </Badge>
        </div>
        <CardDescription>
          Đọc {notesCount} ghi chú text, {textSubmissionsCount} bài làm text và
          OCR {ocrFilesCount} ảnh/PDF (không gửi audio). Kết quả luôn lưu ở
          trạng thái <strong>Bản nháp</strong> chờ bạn duyệt.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {!geminiConfigured ? (
          <Alert>
            <AlertTitle>Chưa cấu hình biến môi trường Gemini</AlertTitle>
            <AlertDescription>
              Cần khai báo <code>GOOGLE_GENERATIVE_AI_API_KEY</code> và{" "}
              <code>GEMINI_MODEL</code> trong <code>.env.local</code> hoặc
              Vercel Environment Variables trước khi gọi Gemini.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1.5 sm:w-64">
            <Label htmlFor="ai-subject-select">Môn học cần tổng hợp</Label>
            <select
              id="ai-subject-select"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
            >
              {subjects.map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.name} ({subj.code})
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            onClick={handleGenerate}
            disabled={
              isPending ||
              !geminiConfigured ||
              !selectedSubjectId ||
              (notesCount === 0 &&
                ocrFilesCount === 0 &&
                textSubmissionsCount === 0)
            }
            className="min-h-11 cursor-pointer"
          >
            <Sparkles data-icon="inline-start" aria-hidden="true" />
            {isPending
              ? "Đang đọc ghi chú & OCR…"
              : "Phân tích & tạo bản nháp AI"}
          </Button>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Không thể phân tích buổi học</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {assessments.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {assessments.map((item) => {
              const subj = subjectMap.get(item.subject_id);
              const isDraft = item.status === "draft";
              return (
                <Link
                  key={item.id}
                  href={`/students/${studentId}/sessions/${sessionId}/review?subjectId=${item.subject_id}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <CheckSquare
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Mở {subj?.code ?? "Đánh giá"} (
                    {isDraft ? "Bản nháp chờ duyệt" : "Đã duyệt"})
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
