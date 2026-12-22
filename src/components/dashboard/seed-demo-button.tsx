"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { seedDemoStudentAction } from "@/app/actions/seed-demo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function SeedDemoButton({
  label = "Khởi tạo học sinh mẫu (Minh Anh · 4 kỹ năng B1 Preliminary)",
}: {
  label?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSeed() {
    setError(null);
    startTransition(async () => {
      const result = await seedDemoStudentAction();
      if (!result.ok) {
        setError(result.error ?? "Không thể khởi tạo dữ liệu mẫu.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        onClick={handleSeed}
        disabled={isPending}
        className="min-h-11 cursor-pointer"
      >
        <Sparkles data-icon="inline-start" aria-hidden="true" />
        {isPending ? "Đang khởi tạo dữ liệu mẫu…" : label}
      </Button>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Lỗi khởi tạo</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
