"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import {
  deleteSubmissionAction,
  getSubmissionSignedUrlAction,
} from "@/app/actions/sessions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SubjectRow, SubmissionRow } from "@/lib/types/database";

const TYPE_LABELS: Record<SubmissionRow["submission_type"], string> = {
  image: "Ảnh",
  pdf: "PDF",
  text: "Text",
  audio: "Audio",
};

function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SubmissionsList({
  submissions,
  subjects,
  studentId,
  sessionId,
}: {
  submissions: SubmissionRow[];
  subjects: SubjectRow[];
  studentId: string;
  sessionId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  function handleOpenFile(submissionId: string) {
    setError(null);
    startTransition(async () => {
      const res = await getSubmissionSignedUrlAction(submissionId);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Không mở được file.");
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  function handleDelete(submissionId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteSubmissionAction({
        submissionId,
        studentId,
        sessionId,
      });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được bài làm.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Bài làm đã lưu ({submissions.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có bài làm nào được tải lên trong buổi này.
          </p>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bài làm</TableHead>
                  <TableHead>Loại / Môn</TableHead>
                  <TableHead>Chi tiết</TableHead>
                  <TableHead>Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.map((sub) => {
                  const subj = sub.subject_id
                    ? subjectMap.get(sub.subject_id)
                    : undefined;

                  return (
                    <TableRow key={sub.id}>
                      <TableCell className="font-medium whitespace-normal">
                        {sub.title}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge variant="secondary">
                            {TYPE_LABELS[sub.submission_type]}
                          </Badge>
                          {subj ? (
                            <Badge variant="outline" translate="no">
                              {subj.code}
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs whitespace-normal text-xs text-muted-foreground">
                        {sub.submission_type === "text" ? (
                          <span className="line-clamp-2">{sub.text_content}</span>
                        ) : (
                          <span className="tabular-nums">
                            {sub.file_name} ({formatFileSize(sub.file_size_bytes)})
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {sub.storage_path ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleOpenFile(sub.id)}
                              className="min-h-9 cursor-pointer"
                            >
                              <ExternalLink data-icon="inline-start" aria-hidden="true" />
                              Mở file
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Xóa bài làm ${sub.title}`}
                            disabled={isPending}
                            onClick={() => handleDelete(sub.id)}
                            className="cursor-pointer text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
