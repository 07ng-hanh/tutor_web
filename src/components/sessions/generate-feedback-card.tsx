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
import type { AssessmentRow, SubjectRow } from "@/lib/types/database";

export function GenerateFeedbackCard({
  studentId,
  studentCode,
  sessionId,
  subjects,
  assessments,
  hasNote,
  ocrFilesCount,
  textSubmissionsCount,
  geminiConfigured,
}: {
  studentId: string;
  studentCode: string;
  sessionId: string;
  subjects: SubjectRow[];
  assessments: AssessmentRow[];
  hasNote: boolean;
  ocrFilesCount: number;
  textSubmissionsCount: number;
  geminiConfigured: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const subjectLabel =
    subjects.map((s) => s.code).join(" + ") || "ESL + B1 Preliminary";
  const hasAnyAssessment = assessments.length > 0;
  const hasDraft = assessments.some((a) => a.status === "draft");
  const allApproved =
    hasAnyAssessment && assessments.every((a) => a.status === "approved");

  function handleGenerate() {
    setError(null);
    startTransition(async () => {
      const res = await generateSessionFeedbackDraftAction({
        studentId,
        sessionId,
      });

      if (!res.ok) {
        setError(res.error ?? "Không sinh được bản nháp feedback.");
        return;
      }

      router.push(`/students/${studentId}/sessions/${sessionId}/review`);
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
              Phân tích AI gộp chung cả buổi ({subjectLabel})
            </CardTitle>
          </div>
          <Badge variant="outline" className="gap-1">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
            Ẩn danh bằng <span translate="no">{studentCode}</span>
          </Badge>
        </div>
        <CardDescription>
          Đọc {hasNote ? "ghi chú chung buổi học" : "0 ghi chú"}, kết quả chấm
          bài &amp; nhận xét các phần đã lưu ({ocrFilesCount} mục ảnh/PDF,{" "}
          {textSubmissionsCount} bài text — không gửi audio) để điền bộ tham số
          chung {subjectLabel}. Kết quả luôn ở trạng thái <strong>Bản nháp</strong>{" "}
          chờ bạn duyệt.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {!geminiConfigured ? (
          <Alert>
            <AlertTitle>Chưa cấu hình API key AI</AlertTitle>
            <AlertDescription>
              Cần khai báo <code>GOOGLE_GENERATIVE_AI_API_KEY</code> (hoặc{" "}
              <code>OPENROUTER</code> bản miễn phí dự phòng) và tùy chọn{" "}
              <code>GEMINI_MODEL=gemini-4-hydrogen</code> trong{" "}
              <code>.env.local</code> hoặc Vercel Environment Variables trước
              khi phân tích bằng AI.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={handleGenerate}
            disabled={
              isPending ||
              !geminiConfigured ||
              (!hasNote && ocrFilesCount === 0 && textSubmissionsCount === 0)
            }
            className="min-h-11 cursor-pointer"
          >
            <Sparkles data-icon="inline-start" aria-hidden="true" />
            {isPending
              ? "Đang phân tích ghi chú & OCR…"
              : `Phân tích ghi chú & tạo feedback nháp (${subjectLabel})`}
          </Button>

          {hasAnyAssessment ? (
            <Link
              href={`/students/${studentId}/sessions/${sessionId}/review`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <CheckSquare
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <span>
                {hasDraft
                  ? "Mở bản nháp feedback chờ duyệt"
                  : allApproved
                    ? "Xem / chỉnh sửa feedback đã duyệt"
                    : "Mở màn hình duyệt feedback"}
              </span>
            </Link>
          ) : null}
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Không thể phân tích buổi học</AlertTitle>
            <AlertDescription className="whitespace-pre-wrap">
              {error}
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
