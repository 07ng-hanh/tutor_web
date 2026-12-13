"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Trash2 } from "lucide-react";
import {
  approveTextbookVocabBatchAction,
  deleteTextbookVocabBatchAction,
} from "@/app/actions/textbook-vocab";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatIsoDateVN } from "@/lib/date-utils";
import type {
  TextbookVocabBatchRow,
  TextbookVocabExtractedItem,
} from "@/lib/types/database";

const CEFR_CHOICES = ["A1", "A2", "B1", "B2", "C1"] as const;

export function TextbookBatchReview({
  studentId,
  batch,
}: {
  studentId: string;
  batch: TextbookVocabBatchRow;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const rawItems = Array.isArray(batch.items) ? batch.items : [];

  const [rows, setRows] = useState<
    Array<TextbookVocabExtractedItem & { selected: boolean }>
  >(() => rawItems.map((item) => ({ ...item, selected: true })));
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedCount = rows.filter((r) => r.selected).length;

  function updateRow(
    idx: number,
    patch: Partial<TextbookVocabExtractedItem & { selected: boolean }>
  ) {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  }

  function handleApprove() {
    const approvedItems = rows
      .filter((r) => r.selected && r.word.trim().length > 0 && r.meaningVi.trim().length > 0)
      .map((r) => ({
        word: r.word.trim(),
        partOfSpeech: r.partOfSpeech.trim() || "noun",
        meaningVi: r.meaningVi.trim(),
        cefrLevel: (CEFR_CHOICES.includes(r.cefrLevel as (typeof CEFR_CHOICES)[number])
          ? r.cefrLevel
          : "A2") as (typeof CEFR_CHOICES)[number],
        exampleSentence: r.exampleSentence.trim(),
        topic: r.topic.trim() || batch.source_title,
      }));

    if (approvedItems.length === 0) {
      setError("Hãy chọn ít nhất 1 từ hợp lệ trước khi duyệt.");
      return;
    }

    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await approveTextbookVocabBatchAction({
        batchId: batch.id,
        studentId,
        subjectId: batch.subject_id,
        items: approvedItems,
      });
      if (!res.ok) {
        setError(res.error ?? "Không duyệt được đợt từ vựng.");
        return;
      }
      setNotice(
        `Đã duyệt! Nạp ${res.insertedCount ?? 0} từ mới vào bộ thẻ FSRS` +
          (res.skippedCount ? ` (bỏ qua ${res.skippedCount} từ đã có).` : ".")
      );
      router.refresh();
    });
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deleteTextbookVocabBatchAction({
        batchId: batch.id,
        studentId,
      });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được bản nháp.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">
            {batch.source_title}
          </span>
          <Badge variant={batch.status === "approved" ? "secondary" : "outline"}>
            {batch.status === "approved" ? "Đã duyệt & nạp FSRS" : "Bản nháp AI"}
          </Badge>
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatIsoDateVN(batch.created_at.slice(0, 10))} · {rows.length} từ
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {batch.status === "draft" ? (
            <Button
              type="button"
              size="sm"
              disabled={isPending || selectedCount === 0}
              onClick={handleApprove}
              className="min-h-9 cursor-pointer text-xs"
            >
              <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
              Duyệt &amp; nạp {selectedCount} từ vào FSRS
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Xóa đợt trích ${batch.source_title}`}
            disabled={isPending}
            onClick={handleDelete}
            className="cursor-pointer text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {batch.status === "draft" ? (
                <TableHead className="w-10">Chọn</TableHead>
              ) : null}
              <TableHead>Từ vựng (EN)</TableHead>
              <TableHead className="w-24">CEFR</TableHead>
              <TableHead>Nghĩa tiếng Việt</TableHead>
              <TableHead>Câu ví dụ (EN)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, idx) => (
              <TableRow key={`${batch.id}-${idx}`}>
                {batch.status === "draft" ? (
                  <TableCell>
                    <Checkbox
                      aria-label={`Chọn từ ${row.word}`}
                      checked={row.selected}
                      onCheckedChange={(v) =>
                        updateRow(idx, { selected: Boolean(v) })
                      }
                    />
                  </TableCell>
                ) : null}
                <TableCell className="whitespace-normal">
                  {batch.status === "draft" ? (
                    <Input
                      aria-label={`Từ tiếng Anh #${idx + 1}`}
                      value={row.word}
                      onChange={(e) => updateRow(idx, { word: e.target.value })}
                      className="h-9 text-xs font-medium"
                    />
                  ) : (
                    <span className="text-xs font-medium" translate="no">
                      {row.word}{" "}
                      {row.partOfSpeech ? (
                        <span className="font-normal text-muted-foreground">
                          ({row.partOfSpeech})
                        </span>
                      ) : null}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {batch.status === "draft" ? (
                    <select
                      aria-label={`Mức CEFR từ ${row.word}`}
                      value={row.cefrLevel}
                      onChange={(e) =>
                        updateRow(idx, { cefrLevel: e.target.value })
                      }
                      className="h-9 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                    >
                      {CEFR_CHOICES.map((lv) => (
                        <option key={lv} value={lv}>
                          {lv}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Badge variant="outline" translate="no">
                      {row.cefrLevel}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="whitespace-normal">
                  {batch.status === "draft" ? (
                    <Input
                      aria-label={`Nghĩa tiếng Việt của ${row.word}`}
                      value={row.meaningVi}
                      onChange={(e) =>
                        updateRow(idx, { meaningVi: e.target.value })
                      }
                      className="h-9 text-xs"
                    />
                  ) : (
                    <span className="text-xs">{row.meaningVi}</span>
                  )}
                </TableCell>
                <TableCell className="max-w-xs whitespace-normal text-xs text-muted-foreground">
                  {row.exampleSentence || "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
