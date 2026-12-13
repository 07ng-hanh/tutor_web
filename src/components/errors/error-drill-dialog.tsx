"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardCopy, Send, Sparkles } from "lucide-react";
import {
  assignErrorDrillAsHomeworkAction,
  generateErrorDrillAction,
} from "@/app/actions/error-bank";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ErrorDrillOutput } from "@/lib/schemas/stage5";

function formatDrillPlainText(drill: ErrorDrillOutput): string {
  const header = `${drill.title}\nHướng dẫn: ${drill.instructionsVi}\n`;
  const questions = drill.exercises
    .map(
      (ex) =>
        `${ex.questionNumber}. [${ex.exerciseType}] ${ex.promptEn}`
    )
    .join("\n");
  const answers = drill.exercises
    .map(
      (ex) =>
        `${ex.questionNumber}. ${ex.answerKey} — ${ex.explanationVi}`
    )
    .join("\n");
  return `${header}\n--- BÀI TẬP ---\n${questions}\n\n--- ĐÁP ÁN (GIÁO VIÊN) ---\n${answers}\n\nGợi ý giáo viên: ${drill.teacherTipVi}`;
}

export function ErrorDrillDialog({
  studentId,
  studentCode,
  selectedErrorIds,
  geminiConfigured,
}: {
  studentId: string;
  studentCode: string;
  selectedErrorIds: string[];
  geminiConfigured: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [exerciseCount, setExerciseCount] = useState(8);
  const [drill, setDrill] = useState<ErrorDrillOutput | null>(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleGenerate() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await generateErrorDrillAction({
        studentId,
        errorIds: selectedErrorIds,
        exerciseCount,
      });
      if (!res.ok || !res.drill) {
        setError(res.error ?? "Không sinh được bài luyện.");
        return;
      }
      setDrill(res.drill);
    });
  }

  async function handleCopy() {
    if (!drill) return;
    await navigator.clipboard.writeText(formatDrillPlainText(drill));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleAssignHomework() {
    if (!drill) return;
    setError(null);
    startTransition(async () => {
      const description = drill.exercises
        .map((ex) => `${ex.questionNumber}. [${ex.exerciseType}] ${ex.promptEn}`)
        .join("\n");
      const res = await assignErrorDrillAsHomeworkAction({
        studentId,
        title: drill.title,
        description,
      });
      if (!res.ok) {
        setError(res.error ?? "Không giao được bài về nhà.");
        return;
      }
      setNotice("Đã giao phiếu bài luyện vào mục Bài về nhà (hạn sau 3 ngày).");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            disabled={!geminiConfigured || selectedErrorIds.length === 0}
            className="min-h-10 cursor-pointer text-xs"
          />
        }
      >
        <Sparkles data-icon="inline-start" aria-hidden="true" />
        Sinh bài luyện AI ({selectedErrorIds.length} lỗi)
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Sinh bài luyện khắc phục lỗi lặp (Bản nháp AI)</DialogTitle>
          <DialogDescription>
            Gửi {selectedErrorIds.length} lỗi đã chọn (ẩn danh{" "}
            <span translate="no">{studentCode}</span>) để Gemini tạo phiếu bài
            tập tiếng Anh kèm đáp án. Bạn kiểm tra trước khi copy hoặc giao về
            nhà.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5 w-36">
            <Label htmlFor="drill-count">Số câu hỏi (4–15)</Label>
            <Input
              id="drill-count"
              type="number"
              inputMode="numeric"
              min={4}
              max={15}
              value={exerciseCount}
              onChange={(e) =>
                setExerciseCount(
                  Math.min(15, Math.max(4, Number(e.target.value) || 8))
                )
              }
              className="h-10 tabular-nums"
            />
          </div>

          <Button
            type="button"
            disabled={isPending || selectedErrorIds.length === 0}
            onClick={handleGenerate}
            className="min-h-10 cursor-pointer"
          >
            <Sparkles data-icon="inline-start" aria-hidden="true" />
            {isPending
              ? "Đang sinh phiếu bài tập…"
              : drill
                ? "Sinh lại bản nháp khác"
                : "Tạo bản nháp bài luyện"}
          </Button>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertDescription className="whitespace-pre-wrap">
              {error}
            </AlertDescription>
          </Alert>
        ) : null}

        {notice ? (
          <Alert>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        ) : null}

        {drill ? (
          <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  {drill.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {drill.instructionsVi}
                </p>
              </div>
              <Badge variant="outline">Bản nháp chờ duyệt</Badge>
            </div>

            <div className="rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Dạng bài &amp; Câu hỏi (EN)</TableHead>
                    <TableHead>Đáp án &amp; Giải thích</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {drill.exercises.map((ex) => (
                    <TableRow key={ex.questionNumber}>
                      <TableCell className="align-top tabular-nums font-medium">
                        {ex.questionNumber}
                      </TableCell>
                      <TableCell className="align-top whitespace-normal text-xs">
                        <Badge variant="secondary" className="mb-1 text-[10px]">
                          {ex.exerciseType}
                        </Badge>
                        <p className="text-foreground">{ex.promptEn}</p>
                      </TableCell>
                      <TableCell className="align-top whitespace-normal text-xs">
                        <p className="font-semibold text-primary">
                          {ex.answerKey}
                        </p>
                        <p className="mt-0.5 text-muted-foreground">
                          {ex.explanationVi}
                        </p>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <p className="text-xs text-muted-foreground">
              <strong>Gợi ý cho giáo viên:</strong> {drill.teacherTipVi}
            </p>
          </div>
        ) : null}

        <DialogFooter className="gap-2">
          {drill ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleCopy}
                className="min-h-10 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check data-icon="inline-start" aria-hidden="true" />
                    Đã copy phiếu bài tập
                  </>
                ) : (
                  <>
                    <ClipboardCopy data-icon="inline-start" aria-hidden="true" />
                    Copy phiếu bài tập
                  </>
                )}
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={handleAssignHomework}
                className="min-h-10 cursor-pointer"
              >
                <Send data-icon="inline-start" aria-hidden="true" />
                Giao làm Bài về nhà
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
