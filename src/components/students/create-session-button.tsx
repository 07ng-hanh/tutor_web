"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createSessionAction } from "@/app/actions/sessions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getTodayIsoDateVN } from "@/lib/date-utils";

export function CreateSessionButton({
  studentId,
  subjectIds,
  label = "+ Tạo buổi hôm nay",
  variant = "default",
}: {
  studentId: string;
  subjectIds: string[];
  label?: string;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCreate() {
    setError(null);
    startTransition(async () => {
      const todayIso = getTodayIsoDateVN();
      const result = await createSessionAction({
        studentId,
        sessionType: "regular",
        sessionDate: todayIso,
        durationMinutes: 120,
        deliveryMode: "offline",
        subjectIds,
      });

      if (!result.ok || !result.sessionId) {
        setError(result.error ?? "Không tạo được buổi học.");
        return;
      }

      router.push(`/students/${studentId}/sessions/${result.sessionId}`);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant={variant}
        onClick={handleCreate}
        disabled={isPending || subjectIds.length === 0}
        className="min-h-11 cursor-pointer"
      >
        <Plus data-icon="inline-start" aria-hidden="true" />
        {isPending ? "Đang tạo buổi…" : label}
      </Button>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
