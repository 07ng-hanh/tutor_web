"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createWritingTaskSubmissionAction } from "@/app/actions/sessions";
import { WritingTaskCard } from "@/components/sessions/writing-task-card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MAX_WRITING_TASKS_PER_SESSION,
  writingSectionAnalysisSchema,
} from "@/lib/schemas/submission-analysis";
import type { SubmissionRow } from "@/lib/types/database";

function isTaskGraded(sub: SubmissionRow): boolean {
  if (!sub.ai_analysis) return false;
  const parsed = writingSectionAnalysisSchema.safeParse(sub.ai_analysis);
  return parsed.success && parsed.data.grading !== null;
}

export function SessionWritingPanel({
  studentId,
  sessionId,
  writingSubmissions,
}: {
  studentId: string;
  sessionId: string;
  writingSubmissions: SubmissionRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(
    writingSubmissions[0]?.id ?? ""
  );

  const activeId = writingSubmissions.some((s) => s.id === selectedId)
    ? selectedId
    : writingSubmissions[0]?.id ?? "";

  const canAddMore = writingSubmissions.length < MAX_WRITING_TASKS_PER_SESSION;

  function handleAddTask() {
    setError(null);
    startTransition(async () => {
      const res = await createWritingTaskSubmissionAction({
        studentId,
        sessionId,
        part: writingSubmissions.length === 0 ? 1 : 2,
        taskType: writingSubmissions.length === 0 ? "email" : "article",
      });
      if (!res.ok || !res.submission) {
        setError(res.error ?? "Không thêm được đề Writing mới.");
        return;
      }
      setSelectedId(res.submission.id);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-base">
            3. Writing ({writingSubmissions.length}/{MAX_WRITING_TASKS_PER_SESSION} đề)
          </CardTitle>
          <CardDescription>
            Mỗi buổi hỗ trợ tối đa {MAX_WRITING_TASKS_PER_SESSION} đề Writing.
            Từng đề tách riêng 3 khung (Tải đề · Bài làm · Feedback) và xuất
            PDF A4 riêng. Toàn bộ lỗi ngữ pháp từ các đề sẽ tự động gộp chung
            vào 1 file Ngữ pháp ở mục phía trên.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending || !canAddMore}
          onClick={handleAddTask}
          className="min-h-10 shrink-0 cursor-pointer text-xs"
        >
          <Plus data-icon="inline-start" aria-hidden="true" />
          {isPending ? "Đang tạo đề…" : "Thêm đề Writing"}
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {writingSubmissions.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-muted/20 px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Chưa có đề Writing nào trong buổi học này. Tải bài scan ở trên
              hoặc bấm nút dưới đây để thêm đề đầu tiên.
            </p>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleAddTask}
              className="min-h-10 cursor-pointer text-xs"
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              Thêm Đề 1
            </Button>
          </div>
        ) : (
          <Tabs
            value={activeId}
            onValueChange={(val) => setSelectedId(String(val))}
          >
            <TabsList className="flex w-full flex-wrap justify-start gap-1 sm:w-fit">
              {writingSubmissions.map((sub, idx) => {
                const graded = isTaskGraded(sub);
                return (
                  <TabsTrigger
                    key={sub.id}
                    value={sub.id}
                    className="min-h-9 cursor-pointer gap-1.5 px-3 text-xs"
                  >
                    <span>Đề {idx + 1}</span>
                    <Badge
                      variant={graded ? "secondary" : "outline"}
                      className="text-[10px]"
                    >
                      {graded ? "Đã chấm" : "Chưa chấm"}
                    </Badge>
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {writingSubmissions.map((sub, idx) => (
              <TabsContent key={sub.id} value={sub.id} className="mt-4">
                <WritingTaskCard
                  key={`${sub.id}-${sub.updated_at}`}
                  submission={sub}
                  taskNumber={idx + 1}
                  studentId={studentId}
                  sessionId={sessionId}
                  onDeleted={() => {
                    const remaining = writingSubmissions.filter(
                      (item) => item.id !== sub.id
                    );
                    setSelectedId(remaining[0]?.id ?? "");
                  }}
                />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}
