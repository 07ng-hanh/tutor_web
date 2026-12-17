"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { updatePlanPhaseAction } from "@/app/actions/plan";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CefrLevel } from "@/lib/schemas/assessment";
import {
  resolveExpectedMetrics,
  type ExpectedMetrics,
  type PlanPhaseStatus,
} from "@/lib/schemas/plan";
import { CEFR_OPTIONS } from "@/lib/schemas/template";
import type { PlanPhaseRow } from "@/lib/types/database";

export function EditPhaseDialog({
  phase,
  studentId,
  subjectCode,
}: {
  phase: PlanPhaseRow;
  studentId: string;
  subjectCode: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(phase.name);
  const [startDate, setStartDate] = useState(phase.start_date);
  const [endDate, setEndDate] = useState(phase.end_date);
  const [sessionsPerWeek, setSessionsPerWeek] = useState(
    phase.sessions_per_week
  );
  const [deliveryMode, setDeliveryMode] = useState(phase.delivery_mode);
  const [status, setStatus] = useState<PlanPhaseStatus>(phase.status);
  const [expectedVocab, setExpectedVocab] = useState(
    phase.expected_vocab ?? ""
  );
  const [expectedGrammar, setExpectedGrammar] = useState(
    phase.expected_grammar ?? ""
  );
  const [expectedSkills, setExpectedSkills] = useState(
    phase.expected_skills ?? ""
  );
  const [expectedAssessment, setExpectedAssessment] = useState(
    phase.expected_assessment ?? ""
  );

  const [expectedMetrics, setExpectedMetrics] = useState<ExpectedMetrics>(() =>
    resolveExpectedMetrics(
      phase.expected_metrics,
      subjectCode,
      phase.phase_number
    )
  );

  const isEsl = subjectCode.toUpperCase() === "ESL";
  const isB1Prelim =
    subjectCode.toUpperCase() === "B1_PRELIM" ||
    subjectCode.toUpperCase() === "AEAS";

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await updatePlanPhaseAction({
        phaseId: phase.id,
        studentId,
        name,
        startDate,
        endDate,
        sessionsPerWeek,
        deliveryMode,
        expectedVocab: expectedVocab.trim() || null,
        expectedGrammar: expectedGrammar.trim() || null,
        expectedSkills: expectedSkills.trim() || null,
        expectedAssessment: expectedAssessment.trim() || null,
        expectedMetrics,
        status,
      });

      if (!res.ok) {
        setError(res.error ?? "Không cập nhật được phase.");
        return;
      }

      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9 cursor-pointer"
          />
        }
      >
        <Pencil data-icon="inline-start" aria-hidden="true" />
        Sửa
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa {phase.name}</DialogTitle>
          <DialogDescription>
            Cập nhật mục tiêu Expected theo phase 2 tuần cho môn{" "}
            <span translate="no">{subjectCode}</span>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`phase-name-${phase.id}`}>Tên Phase</Label>
            <Input
              id={`phase-name-${phase.id}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="h-10"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-start-${phase.id}`}>Từ ngày</Label>
              <Input
                id={`phase-start-${phase.id}`}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-10"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-end-${phase.id}`}>Đến ngày</Label>
              <Input
                id={`phase-end-${phase.id}`}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="h-10"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-spw-${phase.id}`}>Buổi/tuần</Label>
              <Input
                id={`phase-spw-${phase.id}`}
                type="number"
                min={1}
                max={7}
                value={sessionsPerWeek}
                onChange={(e) =>
                  setSessionsPerWeek(Math.max(1, Number(e.target.value) || 2))
                }
                className="h-10 tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-mode-${phase.id}`}>Hình thức</Label>
              <select
                id={`phase-mode-${phase.id}`}
                value={deliveryMode}
                onChange={(e) =>
                  setDeliveryMode(
                    e.target.value as "offline" | "online" | "hybrid"
                  )
                }
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground"
              >
                <option value="offline">Offline</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-vocab-${phase.id}`}>Vocabulary</Label>
              <Textarea
                id={`phase-vocab-${phase.id}`}
                rows={2}
                value={expectedVocab}
                onChange={(e) => setExpectedVocab(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-grammar-${phase.id}`}>Grammar</Label>
              <Textarea
                id={`phase-grammar-${phase.id}`}
                rows={2}
                value={expectedGrammar}
                onChange={(e) => setExpectedGrammar(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-skills-${phase.id}`}>Skills</Label>
              <Textarea
                id={`phase-skills-${phase.id}`}
                rows={2}
                value={expectedSkills}
                onChange={(e) => setExpectedSkills(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`phase-assess-${phase.id}`}>Assessment</Label>
              <Textarea
                id={`phase-assess-${phase.id}`}
                rows={2}
                value={expectedAssessment}
                onChange={(e) => setExpectedAssessment(e.target.value)}
              />
            </div>
          </div>

          {isEsl ? (
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
              <span className="text-xs font-semibold text-foreground">
                Mục tiêu <span translate="no">Expected</span> định lượng (ESL)
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ["listening", "Listening"],
                    ["speaking", "Speaking"],
                    ["reading", "Reading"],
                    ["writing", "Writing"],
                  ] as const
                ).map(([skillKey, label]) => (
                  <div key={skillKey} className="flex flex-col gap-1">
                    <Label
                      htmlFor={`exp-${phase.id}-${skillKey}`}
                      className="text-xs"
                      translate="no"
                    >
                      {label}
                    </Label>
                    <select
                      id={`exp-${phase.id}-${skillKey}`}
                      value={expectedMetrics.levels?.[skillKey] ?? "A2"}
                      onChange={(e) => {
                        const current = expectedMetrics.levels ?? {
                          listening: "A2" as CefrLevel,
                          speaking: "A2" as CefrLevel,
                          reading: "A2" as CefrLevel,
                          writing: "A2" as CefrLevel,
                        };
                        setExpectedMetrics({
                          ...expectedMetrics,
                          levels: {
                            ...current,
                            [skillKey]: e.target.value as CefrLevel,
                          },
                        });
                      }}
                      className="h-9 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                    >
                      {CEFR_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`exp-quiz-${phase.id}`} className="text-xs">
                    Vocab quiz mục tiêu (%)
                  </Label>
                  <Input
                    id={`exp-quiz-${phase.id}`}
                    type="number"
                    min={0}
                    max={100}
                    value={expectedMetrics.vocabQuizTarget ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      setExpectedMetrics({
                        ...expectedMetrics,
                        vocabQuizTarget: raw === "" ? null : Number(raw),
                      });
                    }}
                    className="h-9 tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`exp-conf-${phase.id}`} className="text-xs">
                    Confidence mục tiêu (1–5)
                  </Label>
                  <Input
                    id={`exp-conf-${phase.id}`}
                    type="number"
                    min={1}
                    max={5}
                    value={expectedMetrics.confidenceTarget ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      setExpectedMetrics({
                        ...expectedMetrics,
                        confidenceTarget: raw === "" ? null : Number(raw),
                      });
                    }}
                    className="h-9 tabular-nums"
                  />
                </div>
              </div>
            </div>
          ) : null}

          {isB1Prelim ? (
            <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/30 p-3">
              <Label htmlFor={`exp-b1-${phase.id}`} className="text-xs">
                Tỷ lệ đúng mục tiêu <span translate="no">Expected</span> (B1
                Preliminary %)
              </Label>
              <Input
                id={`exp-b1-${phase.id}`}
                type="number"
                min={0}
                max={100}
                value={expectedMetrics.b1AccuracyTarget ?? ""}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  setExpectedMetrics({
                    ...expectedMetrics,
                    b1AccuracyTarget: raw === "" ? null : Number(raw),
                  });
                }}
                className="h-9 max-w-40 tabular-nums"
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5 sm:max-w-xs">
            <Label htmlFor={`phase-status-${phase.id}`}>Trạng thái Phase</Label>
            <select
              id={`phase-status-${phase.id}`}
              value={status}
              onChange={(e) => setStatus(e.target.value as PlanPhaseStatus)}
              className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground"
            >
              <option value="on_track">Đúng tiến độ</option>
              <option value="delayed">Chậm</option>
              <option value="completed">Xong</option>
            </select>
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="min-h-10 cursor-pointer"
            >
              Đóng
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-10 cursor-pointer"
            >
              {isPending ? "Đang lưu…" : "Lưu thay đổi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
