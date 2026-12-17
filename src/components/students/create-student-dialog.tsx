"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { createStudentAction } from "@/app/actions/students";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { getTodayIsoDateVN, shiftIsoDate } from "@/lib/date-utils";
import type { SubjectTemplateRow } from "@/lib/types/database";

function suggestNextStudentCode(existingCodes: string[]): string {
  const maxNum = existingCodes.reduce((max, code) => {
    const match = /(\d+)$/.exec(code);
    if (!match?.[1]) return max;
    const parsed = Number.parseInt(match[1], 10);
    return Number.isNaN(parsed) ? max : Math.max(max, parsed);
  }, 0);
  return `HS-${String(maxNum + 1).padStart(3, "0")}`;
}

export function CreateStudentDialog({
  templates,
  existingStudentCodes,
}: {
  templates: SubjectTemplateRow[];
  existingStudentCodes: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const todayIso = getTodayIsoDateVN();
  const [studentCode, setStudentCode] = useState(() =>
    suggestNextStudentCode(existingStudentCodes)
  );
  const [fullName, setFullName] = useState("");
  const [targetLevel, setTargetLevel] = useState("A2–B1");
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(() => shiftIsoDate(todayIso, 70));
  const [notes, setNotes] = useState("");
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>(() =>
    templates.slice(0, 2).map((t) => t.id)
  );
  const [createIntakeSession, setCreateIntakeSession] = useState(true);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setStudentCode(suggestNextStudentCode(existingStudentCodes));
      setSelectedTemplateIds(templates.slice(0, 2).map((t) => t.id));
      setError(null);
    }
  }

  function toggleTemplate(id: string) {
    setSelectedTemplateIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (selectedTemplateIds.length === 0) {
      setError("Vui lòng chọn ít nhất 1 môn học từ template.");
      return;
    }

    startTransition(async () => {
      const res = await createStudentAction({
        studentCode,
        fullName,
        targetLevel,
        startDate,
        endDate,
        notes,
        templateIds: selectedTemplateIds,
        createIntakeSession,
      });

      if (!res.ok || !res.studentId) {
        setError(res.error ?? "Không tạo được học sinh mới.");
        return;
      }

      setOpen(false);
      setFullName("");
      setNotes("");
      router.push(`/students/${res.studentId}`);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="min-h-11 cursor-pointer"
          />
        }
      >
        <UserPlus data-icon="inline-start" aria-hidden="true" />
        Thêm học sinh
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Thêm học sinh mới</DialogTitle>
          <DialogDescription>
            Tự động khởi tạo môn học, lộ trình 5 phase (2 tuần/phase) và Buổi 1
            đánh giá đầu vào.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-student-code">Mã học sinh (ẩn danh AI)</Label>
              <Input
                id="new-student-code"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                required
                className="h-11"
                placeholder="HS-002"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-student-name">Họ tên học sinh</Label>
              <Input
                id="new-student-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="h-11"
                placeholder="Gia Bảo"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-student-target">Mục tiêu đầu ra</Label>
              <Input
                id="new-student-target"
                value={targetLevel}
                onChange={(e) => setTargetLevel(e.target.value)}
                className="h-11"
                placeholder="B1 / IELTS 6.0"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-student-start">Ngày bắt đầu</Label>
              <Input
                id="new-student-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-student-end">Dự kiến kết thúc</Label>
              <Input
                id="new-student-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-11"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>Chọn môn học khởi tạo ({selectedTemplateIds.length})</Label>
            {templates.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Chưa có template trong DB; hệ thống sẽ tự tạo ESL / B1
                Preliminary mặc định.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {templates.map((tpl) => {
                  const checked = selectedTemplateIds.includes(tpl.id);
                  return (
                    <label
                      key={tpl.id}
                      className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm hover:bg-muted/60"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleTemplate(tpl.id)}
                      />
                      <span className="font-medium" translate="no">
                        {tpl.code}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {tpl.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
            <Checkbox
              checked={createIntakeSession}
              onCheckedChange={(val) => setCreateIntakeSession(Boolean(val))}
            />
            <span>Tạo sẵn Buổi 1 (Đánh giá đầu vào)</span>
          </label>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-student-notes">Ghi chú hồ sơ (tùy chọn)</Label>
            <Textarea
              id="new-student-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ví dụ: Học trường quốc tế, cần ưu tiên Speaking và Writing."
            />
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
              className="min-h-11 cursor-pointer"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 cursor-pointer"
            >
              {isPending ? "Đang tạo hồ sơ…" : "Tạo học sinh"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
