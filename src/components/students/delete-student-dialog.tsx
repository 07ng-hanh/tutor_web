"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteStudentAllDataAction } from "@/app/actions/students";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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

export function DeleteStudentDialog({
  studentId,
  studentCode,
  studentName,
}: {
  studentId: string;
  studentCode: string;
  studentName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmCode, setConfirmCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await deleteStudentAllDataAction({
        studentId,
        confirmCode,
      });

      if (!result.ok) {
        setError(result.error ?? "Không thể xóa dữ liệu học sinh.");
        return;
      }

      setOpen(false);
      router.push("/");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="destructive"
            className="min-h-11 cursor-pointer"
          />
        }
      >
        <Trash2 data-icon="inline-start" aria-hidden="true" />
        Xóa toàn bộ dữ liệu học sinh
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Xác nhận xóa toàn bộ dữ liệu</DialogTitle>
          <DialogDescription>
            Hành động này sẽ xóa vĩnh viễn hồ sơ{" "}
            <strong>{studentName}</strong> (<code translate="no">{studentCode}</code>),
            các môn học, lộ trình, buổi học, ghi chú, đánh giá và toàn bộ file
            đã upload trên Storage. Không thể hoàn tác.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleDelete} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm-student-code">
              Nhập chính xác mã học sinh <code translate="no">{studentCode}</code> để xác nhận
            </Label>
            <Input
              id="confirm-student-code"
              name="confirmCode"
              autoComplete="off"
              spellCheck={false}
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value)}
              placeholder={`${studentCode}…`}
              className="h-11"
            />
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Không thể xóa</AlertTitle>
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
              Hủy
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isPending || confirmCode.trim().length === 0}
              className="min-h-10 cursor-pointer"
            >
              {isPending ? "Đang xóa…" : "Xóa vĩnh viễn"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
