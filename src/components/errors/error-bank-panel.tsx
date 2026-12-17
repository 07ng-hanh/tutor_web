"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  createErrorItemAction,
  deleteErrorItemAction,
  incrementErrorOccurrenceAction,
  syncErrorsFromApprovedAssessmentsAction,
  updateErrorItemStatusAction,
} from "@/app/actions/error-bank";
import { ErrorDrillDialog } from "@/components/errors/error-drill-dialog";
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
import { Checkbox } from "@/components/ui/checkbox";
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
import { formatIsoDateVN } from "@/lib/date-utils";
import type {
  ErrorItemCategory,
  ErrorItemRow,
  ErrorItemStatus,
} from "@/lib/types/database";

const CATEGORY_LABELS: Record<ErrorItemCategory, string> = {
  grammar: "Grammar",
  vocab: "Vocabulary",
  pronunciation: "Pronunciation",
  reading: "B1 Reading",
  listening: "B1 Listening",
  speaking: "B1 Speaking",
  writing: "Writing",
  b1_prelim: "B1 Preliminary",
  fluency: "Fluency",
};

const STATUS_LABELS: Record<ErrorItemStatus, string> = {
  active: "Đang mắc",
  improving: "Đang tiến bộ",
  resolved: "Đã khắc phục",
};

export function ErrorBankPanel({
  studentId,
  studentCode,
  errorItems,
  geminiConfigured,
}: {
  studentId: string;
  studentCode: string;
  errorItems: ErrorItemRow[];
  geminiConfigured: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<"all" | ErrorItemStatus>(
    "all"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    errorItems
      .filter((e) => e.status !== "resolved")
      .slice(0, 5)
      .map((e) => e.id)
  );

  const [category, setCategory] = useState<ErrorItemCategory>("grammar");
  const [errorPattern, setErrorPattern] = useState("");
  const [studentQuote, setStudentQuote] = useState("");
  const [correction, setCorrection] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered =
    statusFilter === "all"
      ? errorItems
      : errorItems.filter((item) => item.status === statusFilter);

  const validSelectedIds = selectedIds.filter((id) =>
    errorItems.some((item) => item.id === id)
  );

  function toggleSelected(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await createErrorItemAction({
        studentId,
        category,
        errorPattern,
        studentQuote,
        correction,
      });
      if (!res.ok) {
        setError(res.error ?? "Không thêm được lỗi lặp.");
        return;
      }
      setErrorPattern("");
      setStudentQuote("");
      setCorrection("");
      setNotice(
        res.merged
          ? "Lỗi đã tồn tại — tự động tăng số lần lặp thêm +1."
          : "Đã thêm lỗi mới vào Ngân hàng lỗi lặp."
      );
      router.refresh();
    });
  }

  function handleSyncApproved() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await syncErrorsFromApprovedAssessmentsAction(studentId);
      if (!res.ok) {
        setError(res.error ?? "Không đồng bộ được lỗi từ đánh giá.");
        return;
      }
      setNotice(
        res.added && res.added > 0
          ? `Đã nạp ${res.added} lỗi mới từ các đánh giá đã duyệt.`
          : "Không có lỗi mới nào chưa có trong ngân hàng lỗi."
      );
      router.refresh();
    });
  }

  function handleIncrement(errorId: string, delta: number) {
    setError(null);
    startTransition(async () => {
      const res = await incrementErrorOccurrenceAction({
        errorId,
        studentId,
        delta,
      });
      if (!res.ok) setError(res.error ?? "Không cập nhật được.");
      router.refresh();
    });
  }

  function handleStatusChange(errorId: string, status: ErrorItemStatus) {
    setError(null);
    startTransition(async () => {
      const res = await updateErrorItemStatusAction({
        errorId,
        studentId,
        status,
      });
      if (!res.ok) setError(res.error ?? "Không đổi được trạng thái.");
      router.refresh();
    });
  }

  function handleDelete(errorId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteErrorItemAction({ errorId, studentId });
      if (!res.ok) setError(res.error ?? "Không xóa được.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Ngân hàng lỗi lặp ({errorItems.length})
              </CardTitle>
              <CardDescription>
                Tổng hợp lỗi Grammar, Pronunciation, Vocabulary và B1
                Preliminary (R/L/S + Writing) hay lặp để sinh bài luyện đích
                danh bằng AI.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={handleSyncApproved}
                className="min-h-10 cursor-pointer text-xs"
              >
                <RefreshCw data-icon="inline-start" aria-hidden="true" />
                Nạp từ Đánh giá đã duyệt
              </Button>
              <ErrorDrillDialog
                studentId={studentId}
                studentCode={studentCode}
                selectedErrorIds={validSelectedIds}
                geminiConfigured={geminiConfigured}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <form
            onSubmit={handleAdd}
            className="grid gap-2.5 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="err-cat" className="text-xs">
                Nhóm lỗi
              </Label>
              <select
                id="err-cat"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ErrorItemCategory)
                }
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
              >
                {(Object.keys(CATEGORY_LABELS) as ErrorItemCategory[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {CATEGORY_LABELS[key]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="flex flex-col gap-1 lg:col-span-2">
              <Label htmlFor="err-pattern" className="text-xs">
                Mẫu lỗi lặp (ví dụ: quên -s ngôi thứ 3)
              </Label>
              <Input
                id="err-pattern"
                value={errorPattern}
                onChange={(e) => setErrorPattern(e.target.value)}
                required
                placeholder="Thiếu -ed quá khứ đơn / rơi âm cuối /s/…"
                className="h-10 text-xs"
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="err-quote" className="text-xs">
                Câu trích của em (EN)
              </Label>
              <Input
                id="err-quote"
                value={studentQuote}
                onChange={(e) => setStudentQuote(e.target.value)}
                placeholder="Yesterday I go to school…"
                className="h-10 text-xs"
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="err-fix" className="text-xs">
                Cách sửa đúng (EN)
              </Label>
              <div className="flex gap-1.5">
                <Input
                  id="err-fix"
                  value={correction}
                  onChange={(e) => setCorrection(e.target.value)}
                  placeholder="Yesterday I went…"
                  className="h-10 text-xs"
                />
                <Button
                  type="submit"
                  disabled={isPending || errorPattern.trim().length < 2}
                  className="h-10 shrink-0 cursor-pointer px-3 text-xs"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Lưu
                </Button>
              </div>
            </div>
          </form>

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

          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "active", "improving", "resolved"] as const).map((st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                variant={statusFilter === st ? "default" : "outline"}
                onClick={() => setStatusFilter(st)}
                className="min-h-9 cursor-pointer text-xs"
              >
                {st === "all" ? "Tất cả" : STATUS_LABELS[st]}
              </Button>
            ))}
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">Chọn</TableHead>
                  <TableHead>Nhóm &amp; Mẫu lỗi</TableHead>
                  <TableHead>Trích dẫn / Cách sửa</TableHead>
                  <TableHead>Số lần lặp</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="w-14">Xóa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-6 text-center text-muted-foreground"
                    >
                      Chưa có lỗi lặp nào. Thêm thủ công ở trên hoặc bấm
                      &ldquo;Nạp từ Đánh giá đã duyệt&rdquo;.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((item) => {
                    const checked = validSelectedIds.includes(item.id);
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="align-top">
                          <Checkbox
                            aria-label={`Chọn lỗi ${item.error_pattern}`}
                            checked={checked}
                            onCheckedChange={() => toggleSelected(item.id)}
                          />
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline" translate="no">
                              {CATEGORY_LABELS[item.category]}
                            </Badge>
                            <span className="text-xs font-medium text-foreground">
                              {item.error_pattern}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                            Gặp gần nhất: {formatIsoDateVN(item.last_seen_date)}
                          </p>
                        </TableCell>
                        <TableCell className="max-w-xs align-top whitespace-normal text-xs">
                          {item.student_quote ? (
                            <p className="italic text-destructive">
                              &ldquo;{item.student_quote}&rdquo;
                            </p>
                          ) : null}
                          {item.correction ? (
                            <p className="text-primary">→ {item.correction}</p>
                          ) : null}
                          {!item.student_quote && !item.correction ? (
                            <span className="text-muted-foreground">—</span>
                          ) : null}
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="flex items-center gap-1.5 tabular-nums">
                            <Badge variant="secondary">
                              {item.occurrence_count}x
                            </Badge>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleIncrement(item.id, 1)}
                              className="h-8 cursor-pointer px-2 text-xs"
                            >
                              +1
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="align-top">
                          <select
                            aria-label={`Trạng thái lỗi ${item.error_pattern}`}
                            value={item.status}
                            disabled={isPending}
                            onChange={(e) =>
                              handleStatusChange(
                                item.id,
                                e.target.value as ErrorItemStatus
                              )
                            }
                            className="h-9 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                          >
                            {(Object.keys(STATUS_LABELS) as ErrorItemStatus[]).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {STATUS_LABELS[st]}
                                </option>
                              )
                            )}
                          </select>
                        </TableCell>
                        <TableCell className="align-top">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Xóa lỗi ${item.error_pattern}`}
                            disabled={isPending}
                            onClick={() => handleDelete(item.id)}
                            className="cursor-pointer text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
