"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookPlus, Plus, Trash2 } from "lucide-react";
import { addSubjectToStudentAction } from "@/app/actions/students";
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
import type { SubjectTemplateRow } from "@/lib/types/database";

interface ParamDraft {
  label: string;
  valueType: string;
  source: string;
}

function toSafeParamKey(label: string, idx: number): string {
  const cleaned = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return cleaned.length > 0 ? cleaned.slice(0, 32) : `param_${idx + 1}`;
}

export function AddSubjectDialog({
  studentId,
  existingSubjectCodes,
  templates,
}: {
  studentId: string;
  existingSubjectCodes: string[];
  templates: SubjectTemplateRow[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const availableTemplates = templates.filter(
    (t) => !existingSubjectCodes.includes(t.code)
  );
  const [mode, setMode] = useState<"existing_template" | "new_custom_template">(
    availableTemplates.length > 0 ? "existing_template" : "new_custom_template"
  );
  const [templateId, setTemplateId] = useState(availableTemplates[0]?.id ?? "");

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [params, setParams] = useState<ParamDraft[]>([
    { label: "Mức độ hiện tại", valueType: "Band / Điểm 0–100", source: "Giáo viên nhập" },
    { label: "Dạng bài cần cải thiện", valueType: "Danh sách lỗi", source: "Bài làm" },
  ]);

  function addParamRow() {
    setParams((prev) => [
      ...prev,
      { label: "", valueType: "Text / Điểm", source: "Giáo viên nhập" },
    ]);
  }

  function removeParamRow(idx: number) {
    setParams((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateParam(idx: number, patch: Partial<ParamDraft>) {
    setParams((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const payload =
        mode === "existing_template"
          ? { mode: "existing_template" as const, studentId, templateId }
          : {
              mode: "new_custom_template" as const,
              studentId,
              code,
              name,
              description,
              parameters: params
                .filter((p) => p.label.trim().length > 0)
                .map((p, idx) => ({
                  key: toSafeParamKey(p.label, idx),
                  label: p.label.trim(),
                  valueType: p.valueType.trim() || "Text",
                  source: p.source.trim() || "Giáo viên nhập",
                })),
            };

      const res = await addSubjectToStudentAction(payload);
      if (!res.ok) {
        setError(res.error ?? "Không thêm được môn học.");
        return;
      }

      setOpen(false);
      setCode("");
      setName("");
      setDescription("");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button type="button" className="min-h-11 cursor-pointer" />
        }
      >
        <BookPlus data-icon="inline-start" aria-hidden="true" />
        Thêm môn học / Template mới
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Thêm môn học cho học sinh</DialogTitle>
          <DialogDescription>
            Gắn thêm môn từ template sẵn có hoặc tự khai báo môn mới cùng các
            tham số đánh giá riêng.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={mode === "existing_template" ? "default" : "outline"}
            onClick={() => setMode("existing_template")}
            disabled={availableTemplates.length === 0}
            className="min-h-10 cursor-pointer text-xs"
          >
            Chọn template sẵn có ({availableTemplates.length})
          </Button>
          <Button
            type="button"
            variant={mode === "new_custom_template" ? "default" : "outline"}
            onClick={() => setMode("new_custom_template")}
            className="min-h-10 cursor-pointer text-xs"
          >
            Tạo môn mới &amp; tham số
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {mode === "existing_template" ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="select-existing-template">Template môn học</Label>
              <select
                id="select-existing-template"
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                required
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {availableTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.code} — {tpl.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="custom-sub-code">Mã môn (viết tắt)</Label>
                  <Input
                    id="custom-sub-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    placeholder="IELTS / KET / MATH"
                    className="h-11"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="custom-sub-name">Tên môn học</Label>
                  <Input
                    id="custom-sub-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="IELTS Writing & Speaking"
                    className="h-11"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="custom-sub-desc">Mô tả ngắn</Label>
                <Input
                  id="custom-sub-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mục tiêu band 6.5..."
                  className="h-11"
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Label>Tham số đánh giá của môn</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addParamRow}
                    className="min-h-9 cursor-pointer text-xs"
                  >
                    <Plus data-icon="inline-start" aria-hidden="true" />
                    Thêm tham số
                  </Button>
                </div>

                {params.map((param, idx) => (
                  <div
                    key={idx}
                    className="grid items-center gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
                  >
                    <Input
                      value={param.label}
                      onChange={(e) => updateParam(idx, { label: e.target.value })}
                      placeholder="Tên tham số"
                      aria-label={`Tên tham số ${idx + 1}`}
                      className="h-10"
                      required
                    />
                    <Input
                      value={param.valueType}
                      onChange={(e) =>
                        updateParam(idx, { valueType: e.target.value })
                      }
                      placeholder="Kiểu giá trị"
                      aria-label={`Kiểu giá trị ${idx + 1}`}
                      className="h-10"
                      required
                    />
                    <Input
                      value={param.source}
                      onChange={(e) =>
                        updateParam(idx, { source: e.target.value })
                      }
                      placeholder="Nguồn dữ liệu"
                      aria-label={`Nguồn dữ liệu ${idx + 1}`}
                      className="h-10"
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeParamRow(idx)}
                      disabled={params.length <= 1}
                      aria-label="Xóa tham số"
                      className="size-10 cursor-pointer text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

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
              {isPending ? "Đang lưu…" : "Thêm môn & Tạo Plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
