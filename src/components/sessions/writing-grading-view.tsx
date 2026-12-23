import { WritingAnnotatedPreview } from "@/components/sessions/writing-annotated-preview";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { B1WriteGrading } from "@/lib/schemas/submission-analysis";

const CRITERION_LABELS: Record<string, string> = {
  content: "Content (Nội dung)",
  communicative_achievement: "Communicative Achievement (Giao tiếp)",
  organisation: "Organisation (Mạch lạc & liên kết)",
  language: "Language (Từ vựng & ngữ pháp)",
};

export function WritingGradingView({
  grading,
  studentText,
  taskPrompt,
}: {
  grading: B1WriteGrading;
  studentText?: string;
  taskPrompt?: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="default" className="tabular-nums">
          Tổng: {grading.total_score !== null ? `${grading.total_score}/20` : "Chưa đủ điểm"}
        </Badge>
        {grading.average_band !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            TB: {grading.average_band}/5
          </Badge>
        ) : null}
        <Badge variant="outline">{grading.indicative_level}</Badge>
        <Badge variant="outline" className="tabular-nums">
          {grading.word_count} từ · Part {grading.part} ({grading.task_type})
        </Badge>
        {grading.flags.map((flag) => (
          <Badge key={flag} variant="destructive" className="text-[11px]" translate="no">
            {flag}
          </Badge>
        ))}
      </div>

      <WritingAnnotatedPreview
        grading={grading}
        studentText={studentText}
        taskPrompt={taskPrompt}
      />

      {grading.content_points_check.length > 0 ? (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ý đề bài</TableHead>
                <TableHead className="w-28">Trạng thái</TableHead>
                <TableHead>Trích dẫn</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {grading.content_points_check.map((pt, idx) => (
                <TableRow key={idx}>
                  <TableCell className="whitespace-normal text-xs">{pt.point}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        pt.status === "covered"
                          ? "secondary"
                          : pt.status === "partial"
                            ? "outline"
                            : "destructive"
                      }
                      translate="no"
                    >
                      {pt.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-normal text-xs italic text-muted-foreground">
                    {pt.evidence_quote ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tiêu chí (Write.json)</TableHead>
              <TableHead className="w-16">Điểm</TableHead>
              <TableHead>Chi tiết &amp; lỗi trích dẫn</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grading.criteria.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="align-top whitespace-normal text-xs font-medium">
                  {CRITERION_LABELS[c.id] ?? c.id}
                </TableCell>
                <TableCell className="align-top tabular-nums text-xs font-semibold">
                  {c.score !== null ? `${c.score}/5` : "N/A"}
                </TableCell>
                <TableCell className="align-top whitespace-normal text-xs">
                  <p className="text-foreground">{c.reason_vi}</p>
                  {c.weaknesses.length > 0 ? (
                    <ul className="mt-1.5 flex flex-col gap-1 border-t pt-1.5 text-[11px]">
                      {c.weaknesses.map((w, idx) => (
                        <li key={idx}>
                          <span className="italic text-destructive">
                            &ldquo;{w.quote}&rdquo;
                          </span>{" "}
                          <span className="text-muted-foreground">
                            [{w.issue_type}]
                          </span>
                          : {w.explanation_vi}{" "}
                          <span className="font-medium text-primary">
                            → {w.suggested_fix_en}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-2 text-xs sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-2.5">
          <p className="font-semibold text-foreground">Liên kết &amp; từ nối</p>
          <p className="mt-1 text-muted-foreground">
            Đúng:{" "}
            {grading.linking_devices.used_correctly.join(", ") || "Chưa nổi bật"}
          </p>
          {grading.linking_devices.missing_types_vi.length > 0 ? (
            <p className="mt-0.5 text-muted-foreground">
              Còn thiếu: {grading.linking_devices.missing_types_vi.join(", ")}
            </p>
          ) : null}
        </div>
        <div className="rounded-lg border bg-card p-2.5">
          <p className="font-semibold text-foreground">3 ưu tiên cải thiện</p>
          <ul className="mt-1 list-disc pl-4 text-muted-foreground">
            {grading.top_3_priorities_vi.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
