"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, MessageSquareText, Save, Sparkles } from "lucide-react";
import { saveSessionZaloSummaryAction } from "@/app/actions/reports";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ZaloSummaryCard({
  studentId,
  sessionId,
  initialSummary,
  suggestedTemplate,
}: {
  studentId: string;
  sessionId: string;
  initialSummary: string | null;
  suggestedTemplate: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [summary, setSummary] = useState(
    initialSummary && initialSummary.trim().length > 0
      ? initialSummary
      : suggestedTemplate
  );
  const [copied, setCopied] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCopy() {
    setError(null);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Trình duyệt chưa cấp quyền clipboard; hãy bôi đen và copy thủ công.");
    }
  }

  function handleSave() {
    setError(null);
    setSavedMsg(null);
    startTransition(async () => {
      const res = await saveSessionZaloSummaryAction({
        sessionId,
        studentId,
        zaloSummary: summary,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được tóm tắt Zalo.");
        return;
      }
      setSavedMsg("Đã lưu tóm tắt Zalo cho buổi học này.");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareText
              className="size-5 text-primary"
              aria-hidden="true"
            />
            <CardTitle className="text-base">
              Tóm tắt 3–4 dòng gửi Zalo sau buổi học
            </CardTitle>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSummary(suggestedTemplate)}
            className="min-h-9 cursor-pointer text-xs"
          >
            <Sparkles data-icon="inline-start" aria-hidden="true" />
            Tạo lại từ ghi chú
          </Button>
        </div>
        <CardDescription>
          Bấm copy để dán nhanh cho phụ huynh ngay sau khi dạy xong.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <Label htmlFor="zalo-summary-text" className="sr-only">
          Nội dung tóm tắt Zalo
        </Label>
        <Textarea
          id="zalo-summary-text"
          rows={4}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {savedMsg ? (
          <Alert>
            <AlertDescription>{savedMsg}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handleCopy}
            className="min-h-10 cursor-pointer"
          >
            {copied ? (
              <Check data-icon="inline-start" aria-hidden="true" />
            ) : (
              <Copy data-icon="inline-start" aria-hidden="true" />
            )}
            {copied ? "Đã copy vào clipboard" : "Copy vào Zalo"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending || summary.trim().length === 0}
            onClick={handleSave}
            className="min-h-10 cursor-pointer"
          >
            <Save data-icon="inline-start" aria-hidden="true" />
            {isPending ? "Đang lưu…" : "Lưu tóm tắt"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
