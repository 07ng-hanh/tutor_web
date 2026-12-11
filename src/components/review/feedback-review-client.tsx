"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save, Trash2 } from "lucide-react";
import {
  approveAssessmentDraftAction,
  discardAssessmentDraftAction,
  saveAssessmentDraftEditsAction,
} from "@/app/actions/ai-feedback";
import { AeasMetricsSection } from "@/components/intake/aeas-metrics-section";
import { EslMetricsSection } from "@/components/intake/esl-metrics-section";
import { EvidenceTable } from "@/components/review/evidence-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  aeasMetricsSchema,
  createDefaultAeasMetrics,
  createDefaultEslMetrics,
  eslMetricsSchema,
  type AeasMetrics,
  type EslMetrics,
} from "@/lib/schemas/assessment";
import type { AssessmentRow, SubjectRow } from "@/lib/types/database";

export function FeedbackReviewClient({
  assessment,
  subject,
  studentId,
  sessionId,
}: {
  assessment: AssessmentRow;
  subject: SubjectRow;
  studentId: string;
  sessionId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAeas = subject.code.toUpperCase() === "AEAS";

  const [eslMetrics, setEslMetrics] = useState<EslMetrics>(() => {
    const parsed = eslMetricsSchema.safeParse(assessment.metrics);
    return parsed.success ? parsed.data : createDefaultEslMetrics();
  });

  const [aeasMetrics, setAeasMetrics] = useState<AeasMetrics>(() => {
    const parsed = aeasMetricsSchema.safeParse(assessment.metrics);
    return parsed.success ? parsed.data : createDefaultAeasMetrics();
  });

  const [summary, setSummary] = useState(assessment.summary ?? "");

  const currentMetrics = isAeas ? aeasMetrics : eslMetrics;

  function handleSaveDraft() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await saveAssessmentDraftEditsAction({
        assessmentId: assessment.id,
        studentId,
        sessionId,
        subjectCode: subject.code,
        metrics: currentMetrics,
        summary,
      });

      if (!res.ok) {
        setError(res.error ?? "Không lưu được chỉnh sửa nháp.");
        return;
      }

      setNotice("Đã lưu bản nháp (chưa tính vào tiến độ cho tới khi Duyệt).");
      router.refresh();
    });
  }

  function handleApprove() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await approveAssessmentDraftAction({
        assessmentId: assessment.id,
        studentId,
        sessionId,
        subjectCode: subject.code,
        metrics: currentMetrics,
        summary,
      });

      if (!res.ok) {
        setError(res.error ?? "Không duyệt được đánh giá.");
        return;
      }

      setNotice(
        "Đã Duyệt! Dữ liệu đã được cập nhật vào Actual và bảng so sánh Expected vs Actual."
      );
      router.refresh();
    });
  }

  function handleDiscardDraft() {
    setError(null);
    startTransition(async () => {
      const res = await discardAssessmentDraftAction({
        assessmentId: assessment.id,
        studentId,
        sessionId,
      });

      if (!res.ok) {
        setError(res.error ?? "Không xóa được bản nháp.");
        return;
      }

      router.push(`/students/${studentId}/sessions/${sessionId}`);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" translate="no">
          {subject.code}
        </Badge>
        <Badge
          variant={assessment.status === "approved" ? "default" : "destructive"}
        >
          {assessment.status === "approved"
            ? "Đã duyệt (Đang tính vào Actual)"
            : "Bản nháp (Chưa tính vào tiến độ)"}
        </Badge>
        <Badge variant="secondary">
          {assessment.source === "ai_draft" ? "Nguồn: Gemini AI" : "Nguồn: Thủ công"}
        </Badge>
      </div>

      <EvidenceTable rawEvidence={assessment.evidence} />

      {isAeas ? (
        <AeasMetricsSection value={aeasMetrics} onChange={setAeasMetrics} />
      ) : (
        <EslMetricsSection value={eslMetrics} onChange={setEslMetrics} />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tóm tắt buổi học (sửa trước khi duyệt)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="review-summary" className="sr-only">
              Tóm tắt buổi học
            </Label>
            <Textarea
              id="review-summary"
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Nhận xét tổng hợp buổi học…"
            />
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Chưa hoàn tất</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {notice ? (
            <Alert>
              <CheckCircle2 aria-hidden="true" />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {assessment.status === "draft" ? (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isPending}
                  onClick={handleDiscardDraft}
                  className="min-h-11 cursor-pointer"
                >
                  <Trash2 data-icon="inline-start" aria-hidden="true" />
                  Xóa bản nháp
                </Button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={handleSaveDraft}
                className="min-h-11 cursor-pointer"
              >
                <Save data-icon="inline-start" aria-hidden="true" />
                Lưu nháp
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={handleApprove}
                className="min-h-11 cursor-pointer"
              >
                <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
                {isPending
                  ? "Đang xử lý…"
                  : assessment.status === "approved"
                  ? "Cập nhật đánh giá đã duyệt"
                  : "Duyệt & đưa vào tiến độ"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
