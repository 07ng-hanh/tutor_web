import { Quote } from "lucide-react";
import type { EvidenceItem, OcrExtract } from "@/lib/schemas/ai-feedback";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const FIELD_LABELS: Record<string, string> = {
  levels: "Level (Listening / Speaking / Reading / Writing)",
  vocabulary: "Vocabulary",
  grammar: "Grammar",
  pronunciation: "Pronunciation",
  fluency: "Fluency",
  confidence: "Confidence",
  schoolTextbook: "School textbook",
  learningStyle: "Learning style",
  questionTypes: "B1 Preliminary question types",
  scoreBySection: "Score by section (R/L/S + Writing)",
};

export function EvidenceTable({
  rawEvidence,
}: {
  rawEvidence: Record<string, unknown>;
}) {
  const fieldsObj =
    rawEvidence.fields && typeof rawEvidence.fields === "object"
      ? (rawEvidence.fields as Record<string, EvidenceItem>)
      : {};

  const ocrTranscripts = Array.isArray(rawEvidence.ocrTranscripts)
    ? (rawEvidence.ocrTranscripts as OcrExtract[])
    : [];

  const entries = Object.entries(fieldsObj);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Quote className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-base">
              Trích dẫn gốc (Evidence) do AI đối chiếu
            </CardTitle>
          </div>
          <CardDescription>
            Kiểm tra nguồn trích dẫn từ ghi chú thô hoặc bài làm trước khi bấm
            &ldquo;Duyệt&rdquo;.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Chưa có trích dẫn tự động (đánh giá thủ công hoặc chưa chạy AI).
            </p>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tham số</TableHead>
                    <TableHead>Trích dẫn gốc</TableHead>
                    <TableHead>Nguồn</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map(([key, item]) => (
                    <TableRow key={key}>
                      <TableCell className="font-medium whitespace-normal">
                        {FIELD_LABELS[key] ?? key}
                      </TableCell>
                      <TableCell className="max-w-md whitespace-normal text-xs italic text-foreground">
                        &ldquo;{item?.quote ?? "—"}&rdquo;
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <Badge variant="outline">{item?.source ?? "—"}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {ocrTranscripts.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Nội dung OCR đọc từ ảnh / PDF ({ocrTranscripts.length} tệp)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {ocrTranscripts.map((doc, idx) => (
              <div
                key={`${doc.submissionTitle}-${idx}`}
                className="rounded-lg border bg-muted/30 p-3"
              >
                <p className="mb-1 text-xs font-semibold text-foreground">
                  {doc.submissionTitle}
                </p>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {doc.extractedText}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
