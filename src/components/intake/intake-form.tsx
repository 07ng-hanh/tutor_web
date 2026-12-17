"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import { saveIntakeAssessmentAction } from "@/app/actions/intake";
import { AdjustmentSuggestionsCard } from "@/components/intake/adjustment-suggestions-card";
import { B1PrelimMetricsSection } from "@/components/intake/b1-prelim-metrics-section";
import { EslMetricsSection } from "@/components/intake/esl-metrics-section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { derivePhaseFromDate, deriveWeekNumber } from "@/lib/date-utils";
import {
  buildIntakeSuggestions,
  type AdjustmentSuggestion,
} from "@/lib/intake-suggestions";
import {
  createDefaultB1PrelimMetrics,
  createDefaultEslMetrics,
  type B1PrelimMetrics,
  type EslMetrics,
} from "@/lib/schemas/assessment";
import type { PlanPhaseRow } from "@/lib/types/database";

interface IntakeFormProps {
  studentId: string;
  studentStartDate: string;
  initialSessionId?: string;
  initialSessionDate: string;
  initialDurationMinutes: number;
  initialDeliveryMode: "offline" | "online";
  eslSubjectId?: string;
  b1SubjectId?: string;
  initialEslMetrics?: EslMetrics | null;
  initialB1Metrics?: B1PrelimMetrics | null;
  initialSummary?: string;
  phases: PlanPhaseRow[];
}

export function IntakeForm({
  studentId,
  studentStartDate,
  initialSessionId,
  initialSessionDate,
  initialDurationMinutes,
  initialDeliveryMode,
  eslSubjectId,
  b1SubjectId,
  initialEslMetrics,
  initialB1Metrics,
  initialSummary = "",
  phases,
}: IntakeFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [sessionDate, setSessionDate] = useState(initialSessionDate);
  const [durationMinutes, setDurationMinutes] = useState(
    initialDurationMinutes
  );
  const [deliveryMode, setDeliveryMode] = useState<"offline" | "online">(
    initialDeliveryMode
  );

  const [includeEsl, setIncludeEsl] = useState(Boolean(eslSubjectId));
  const [includeB1, setIncludeB1] = useState(Boolean(b1SubjectId));

  const [eslMetrics, setEslMetrics] = useState<EslMetrics>(
    initialEslMetrics ?? createDefaultEslMetrics()
  );
  const [b1Metrics, setB1Metrics] = useState<B1PrelimMetrics>(
    initialB1Metrics ?? createDefaultB1PrelimMetrics()
  );
  const [summary, setSummary] = useState(initialSummary);

  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [savedSuggestions, setSavedSuggestions] = useState<
    AdjustmentSuggestion[] | null
  >(() =>
    initialEslMetrics || initialB1Metrics
      ? buildIntakeSuggestions(initialEslMetrics, initialB1Metrics)
      : null
  );

  const derived = useMemo(() => {
    const phaseInfo = derivePhaseFromDate(sessionDate, phases);
    const weekNumber = deriveWeekNumber(sessionDate, studentStartDate);
    return {
      phaseNumber: phaseInfo.phaseNumber,
      phaseName: phaseInfo.phaseName,
      weekNumber,
    };
  }, [sessionDate, phases, studentStartDate]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    startTransition(async () => {
      const result = await saveIntakeAssessmentAction({
        studentId,
        sessionId: initialSessionId,
        sessionDate,
        phaseNumber: derived.phaseNumber,
        weekNumber: derived.weekNumber,
        durationMinutes,
        deliveryMode,
        eslSubjectId: includeEsl ? eslSubjectId : undefined,
        b1SubjectId: includeB1 ? b1SubjectId : undefined,
        eslMetrics: includeEsl ? eslMetrics : undefined,
        b1Metrics: includeB1 ? b1Metrics : undefined,
        summary,
      });

      if (!result.ok) {
        setError(result.error ?? "Không lưu được đánh giá đầu vào.");
        return;
      }

      setSavedNotice(true);
      setSavedSuggestions(result.suggestions ?? []);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {/* Thông tin buổi đầu vào */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Thông tin Buổi 1 (Tự suy ra Phase &amp; Tuần)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="intake-date">Ngày đánh giá</Label>
              <Input
                id="intake-date"
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
                className="h-11"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="intake-duration">Thời lượng (phút)</Label>
              <Input
                id="intake-duration"
                type="number"
                inputMode="numeric"
                min={15}
                max={300}
                value={durationMinutes}
                onChange={(e) =>
                  setDurationMinutes(Number(e.target.value) || 120)
                }
                className="h-11 tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="intake-mode">Hình thức</Label>
              <select
                id="intake-mode"
                value={deliveryMode}
                onChange={(e) =>
                  setDeliveryMode(e.target.value as "offline" | "online")
                }
                className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="offline">Offline (trực tiếp)</option>
                <option value="online">Online</option>
              </select>
            </div>

            <div className="flex flex-col justify-center rounded-lg border bg-muted/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground">Tự suy ra từ lịch</span>
              <span className="font-semibold text-foreground tabular-nums">
                {derived.phaseNumber ? `Phase ${derived.phaseNumber}` : "Chưa có Phase"} · Tuần {derived.weekNumber}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            {eslSubjectId ? (
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={includeEsl}
                  onCheckedChange={(checked) => setIncludeEsl(Boolean(checked))}
                />
                <span>Đánh giá môn <span translate="no">ESL</span></span>
              </label>
            ) : null}

            {b1SubjectId ? (
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={includeB1}
                  onCheckedChange={(checked) => setIncludeB1(Boolean(checked))}
                />
                <span>
                  Đánh giá môn <span translate="no">B1 Preliminary</span>
                </span>
              </label>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {includeEsl && eslSubjectId ? (
        <EslMetricsSection value={eslMetrics} onChange={setEslMetrics} />
      ) : null}

      {includeB1 && b1SubjectId ? (
        <B1PrelimMetricsSection value={b1Metrics} onChange={setB1Metrics} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nhận xét tổng hợp Buổi 1</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Label htmlFor="intake-summary" className="sr-only">
            Nhận xét tổng hợp Buổi 1
          </Label>
          <Textarea
            id="intake-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Điểm mạnh nổi bật, mục tiêu ưu tiên 2 tuần đầu, thái độ học tập…"
          />

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Chưa lưu được</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {savedNotice ? (
            <Alert>
              <CheckCircle2 aria-hidden="true" />
              <AlertTitle>Đã lưu đánh giá đầu vào Buổi 1</AlertTitle>
              <AlertDescription>
                Kết quả đã được đánh dấu <strong translate="no">Approved</strong> và cập nhật lên Dashboard.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              disabled={isPending || (!includeEsl && !includeB1)}
              className="min-h-11 w-full cursor-pointer sm:w-auto"
            >
              <Save data-icon="inline-start" aria-hidden="true" />
              {isPending
                ? "Đang lưu đánh giá…"
                : "Lưu đánh giá đầu vào & xem gợi ý lộ trình"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {savedSuggestions !== null ? (
        <AdjustmentSuggestionsCard suggestions={savedSuggestions} />
      ) : null}
    </form>
  );
}
