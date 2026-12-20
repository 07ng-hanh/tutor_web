"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  setSubjectCurrentPhaseAction,
  updatePlanPhaseStatusAction,
} from "@/app/actions/plan";
import { EditPhaseDialog } from "@/components/plan/edit-phase-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatShortRangeVN } from "@/lib/date-utils";
import type { PlanPhaseStatus } from "@/lib/schemas/plan";
import type { PlanPhaseRow, SubjectRow } from "@/lib/types/database";

export function PlanPhaseTable({
  studentId,
  subject,
  planTitle,
  phases,
}: {
  studentId: string;
  subject: SubjectRow;
  planTitle: string;
  phases: PlanPhaseRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const sortedPhases = [...phases].sort(
    (a, b) => a.phase_number - b.phase_number
  );

  function handleStatusChange(phaseId: string, nextStatus: PlanPhaseStatus) {
    setError(null);
    startTransition(async () => {
      const res = await updatePlanPhaseStatusAction({
        phaseId,
        studentId,
        status: nextStatus,
      });
      if (!res.ok) {
        setError(res.error ?? "Không đổi được trạng thái phase.");
        return;
      }
      router.refresh();
    });
  }

  function handleSetCurrent(phaseNumber: number) {
    setError(null);
    startTransition(async () => {
      const res = await setSubjectCurrentPhaseAction({
        subjectId: subject.id,
        studentId,
        phaseNumber,
      });
      if (!res.ok) {
        setError(res.error ?? "Không đổi được phase hiện tại.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">
              {planTitle} (<span translate="no">{subject.code}</span>)
            </CardTitle>
            <CardDescription>
              Mỗi phase 2 tuần. Bấm trạng thái để cập nhật nhanh tiến độ hoặc
              chỉnh chi tiết <span translate="no">Expected</span>.
            </CardDescription>
          </div>
          <Badge variant="outline" translate="no">
            Đang ở Phase {subject.current_phase_index}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thời gian / Phase</TableHead>
                <TableHead>Vocabulary</TableHead>
                <TableHead>Grammar</TableHead>
                <TableHead>Skills</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedPhases.map((phase) => {
                const isCurrent =
                  phase.phase_number === subject.current_phase_index;
                return (
                  <TableRow
                    key={phase.id}
                    className={isCurrent ? "bg-accent/40" : undefined}
                  >
                    <TableCell className="min-w-44 whitespace-normal align-top">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {phase.name}
                          </span>
                          {isCurrent ? (
                            <Badge variant="default">Hiện tại</Badge>
                          ) : null}
                        </div>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {formatShortRangeVN(phase.start_date, phase.end_date)} ·{" "}
                          {phase.sessions_per_week} buổi/tuần (
                          {phase.delivery_mode})
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-40 whitespace-normal align-top text-xs">
                      {phase.expected_vocab ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-40 whitespace-normal align-top text-xs">
                      {phase.expected_grammar ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-44 whitespace-normal align-top text-xs">
                      {phase.expected_skills ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-40 whitespace-normal align-top text-xs">
                      {phase.expected_assessment ?? "—"}
                    </TableCell>
                    <TableCell className="align-top">
                      <select
                        aria-label={`Trạng thái ${phase.name}`}
                        value={phase.status}
                        disabled={isPending}
                        onChange={(e) =>
                          handleStatusChange(
                            phase.id,
                            e.target.value as PlanPhaseStatus
                          )
                        }
                        className="h-9 rounded-lg border border-input bg-card px-2 text-xs font-medium text-foreground"
                      >
                        <option value="on_track">Đúng tiến độ</option>
                        <option value="delayed">Chậm</option>
                        <option value="completed">Xong</option>
                      </select>
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <EditPhaseDialog
                          phase={phase}
                          studentId={studentId}
                          subjectCode={subject.code}
                        />
                        <Link
                          href={`/students/${studentId}?tab=phase-packs&phase=${phase.phase_number}`}
                          className="inline-flex min-h-9 items-center rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                        >
                          Tổng hợp TV/NP
                        </Link>
                        {!isCurrent ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleSetCurrent(phase.phase_number)}
                            className="min-h-9 cursor-pointer text-xs"
                          >
                            Chọn học
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
