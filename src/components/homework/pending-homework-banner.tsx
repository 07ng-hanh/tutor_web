"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardList } from "lucide-react";
import { updateAssignmentAction } from "@/app/actions/assignments";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatIsoDateVN } from "@/lib/date-utils";
import type { AssignmentRow, SubjectRow } from "@/lib/types/database";

export function PendingHomeworkBanner({
  studentId,
  assignments,
  subjects,
}: {
  studentId: string;
  assignments: AssignmentRow[];
  subjects: SubjectRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (assignments.length === 0) return null;

  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  function handleQuickMark(
    assignmentId: string,
    status: "submitted" | "missed"
  ) {
    startTransition(async () => {
      await updateAssignmentAction({
        assignmentId,
        studentId,
        status,
      });
      router.refresh();
    });
  }

  return (
    <Alert className="border-amber-500/50 bg-amber-50/70 dark:bg-amber-950/20">
      <ClipboardList className="text-amber-600" aria-hidden="true" />
      <AlertTitle>
        Bài về nhà chưa nộp đầu buổi ({assignments.length})
      </AlertTitle>
      <AlertDescription className="mt-1.5 flex flex-col gap-2">
        {assignments.map((item) => {
          const subject = item.subject_id
            ? subjectById.get(item.subject_id)
            : undefined;
          return (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background/90 px-3 py-2"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {subject ? (
                  <Badge variant="outline" translate="no">
                    {subject.code}
                  </Badge>
                ) : null}
                <span className="font-semibold text-foreground">
                  {item.title}
                </span>
                {item.due_date ? (
                  <span className="tabular-nums text-muted-foreground">
                    Hạn: {formatIsoDateVN(item.due_date)}
                  </span>
                ) : null}
                {item.status === "missed" ? (
                  <Badge variant="destructive">Chưa nộp</Badge>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleQuickMark(item.id, "submitted")}
                  className="min-h-9 cursor-pointer text-xs"
                >
                  <Check data-icon="inline-start" aria-hidden="true" />
                  Đã nộp
                </Button>
                {item.status !== "missed" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleQuickMark(item.id, "missed")}
                    className="min-h-9 cursor-pointer text-xs"
                  >
                    Quá hạn
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </AlertDescription>
    </Alert>
  );
}
