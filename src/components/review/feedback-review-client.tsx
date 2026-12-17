"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save, Trash2 } from "lucide-react";
import {
  approveSessionFeedbackAction,
  discardSessionFeedbackDraftAction,
  saveSessionFeedbackDraftAction,
} from "@/app/actions/ai-feedback";
import { B1PrelimMetricsSection } from "@/components/intake/b1-prelim-metrics-section";
import { EslMetricsSection } from "@/components/intake/esl-metrics-section";
import { EvidenceTable } from "@/components/review/evidence-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EvidenceItem, OcrExtract } from "@/lib/schemas/ai-feedback";
import {
  b1PrelimMetricsSchema,
  createDefaultB1PrelimMetrics,
  createDefaultEslMetrics,
  eslMetricsSchema,
  type B1PrelimMetrics,
  type EslMetrics,
} from "@/lib/schemas/assessment";
import type { AssessmentRow, SubjectRow } from "@/lib/types/database";

function mergeEvidence(
  eslAssessment: AssessmentRow | null,
  b1Assessment: AssessmentRow | null
): Record<string, unknown> {
  const fields: Record<string, EvidenceItem> = {};
  const seenOcr = new Set<string>();
  const ocrTranscripts: OcrExtract[] = [];

  for (const item of [eslAssessment, b1Assessment]) {
    if (!item?.evidence || typeof item.evidence !== "object") continue;
    const rawFields = item.evidence.fields;
    if (rawFields && typeof rawFields === "object") {
      for (const [key, val] of Object.entries(
        rawFields as Record<string, EvidenceItem>
      )) {
        if (!fields[key]) {
          fields[key] = val;
        }
      }
    }
    const rawOcr = item.evidence.ocrTranscripts;
    if (Array.isArray(rawOcr)) {
      for (const doc of rawOcr as OcrExtract[]) {
        const sig = `${doc.submissionTitle}::${doc.extractedText}`;
        if (!seenOcr.has(sig)) {
          seenOcr.add(sig);
          ocrTranscripts.push(doc);
        }
      }
    }
  }

  return { fields, ocrTranscripts };
}

export function FeedbackReviewClient({
  eslAssessment,
  b1Assessment,
  subjects,
  studentId,
  sessionId,
}: {
  eslAssessment: AssessmentRow | null;
  b1Assessment: AssessmentRow | null;
  subjects: SubjectRow[];
  studentId: string;
  sessionId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [eslMetrics, setEslMetrics] = useState<EslMetrics>(() => {
    if (!eslAssessment) return createDefaultEslMetrics();
    const parsed = eslMetricsSchema.safeParse(eslAssessment.metrics);
    return parsed.success ? parsed.data : createDefaultEslMetrics();
  });

  const [b1Metrics, setB1Metrics] = useState<B1PrelimMetrics>(() => {
    if (!b1Assessment) return createDefaultB1PrelimMetrics();
    const parsed = b1PrelimMetricsSchema.safeParse(b1Assessment.metrics);
    return parsed.success ? parsed.data : createDefaultB1PrelimMetrics();
  });

  const [summary, setSummary] = useState(
    eslAssessment?.summary ?? b1Assessment?.summary ?? ""
  );

  const presentAssessments = [eslAssessment, b1Assessment].filter(
    (a): a is AssessmentRow => a !== null
  );
  const hasDraft = presentAssessments.some((a) => a.status === "draft");
  const isAllApproved =
    presentAssessments.length > 0 &&
    presentAssessments.every((a) => a.status === "approved");
  const isFromAi = presentAssessments.some((a) => a.source === "ai_draft");

  const combinedEvidence = mergeEvidence(eslAssessment, b1Assessment);

  function buildPayload() {
    return {
      studentId,
      sessionId,
      eslAssessmentId: eslAssessment?.id ?? null,
      b1AssessmentId: b1Assessment?.id ?? null,
      eslMetrics: eslAssessment ? eslMetrics : null,
      b1Metrics: b1Assessment ? b1Metrics : null,
      summary,
    };
  }

  function handleSaveDraft() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await saveSessionFeedbackDraftAction(buildPayload());
      if (!res.ok) {
        setError(res.error ?? "Không lưu được chỉnh sửa nháp.");
        return;
      }
      setNotice("Đã lưu bản nháp chung (chưa tính vào tiến độ cho tới khi Duyệt).");
      router.refresh();
    });
  }

  function handleApprove() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await approveSessionFeedbackAction(buildPayload());
      if (!res.ok) {
        setError(res.error ?? "Không duyệt được đánh giá.");
        return;
      }
      setNotice(
        "Đã Duyệt feedback chung của buổi học! Toàn bộ chỉ số ESL + B1 Preliminary đã cập nhật vào Actual."
      );
      router.refresh();
    });
  }

  function handleDiscardDraft() {
    setError(null);
    startTransition(async () => {
      const res = await discardSessionFeedbackDraftAction({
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
        {subjects.map((s) => (
          <Badge key={s.id} variant="outline" translate="no">
            {s.code}
          </Badge>
        ))}
        <Badge variant={isAllApproved ? "default" : "destructive"}>
          {isAllApproved
            ? "Đã duyệt (Đang tính vào Actual)"
            : "Bản nháp chờ duyệt (Chưa tính vào tiến độ)"}
        </Badge>
        <Badge variant="secondary">
          {isFromAi ? "Nguồn: AI (Gemini / OpenRouter)" : "Nguồn: Thủ công"}
        </Badge>
      </div>

      <EvidenceTable rawEvidence={combinedEvidence} />

      {eslAssessment ? (
        <EslMetricsSection value={eslMetrics} onChange={setEslMetrics} />
      ) : null}

      {b1Assessment ? (
        <B1PrelimMetricsSection
          value={b1Metrics}
          onChange={setB1Metrics}
          hideLearningStyle={Boolean(eslAssessment)}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Tóm tắt chung buổi học (sửa trước khi duyệt)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="review-summary" className="sr-only">
              Tóm tắt chung buổi học
            </Label>
            <Textarea
              id="review-summary"
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Nhận xét tổng hợp chung buổi học (ESL + B1 Preliminary)…"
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
              {hasDraft ? (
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
                  : isAllApproved
                    ? "Cập nhật feedback đã duyệt"
                    : "Duyệt & đưa vào tiến độ"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
