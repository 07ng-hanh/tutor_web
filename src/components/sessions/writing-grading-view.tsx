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

export function WritingGradingView({
  grading,
  studentText,
  taskPrompt,
}: {
  grading: B1WriteGrading;
  studentText?: string;
  taskPrompt?: string;
}) {
  const recommendations =
    grading.top_3_priorities_vi.length > 0
      ? grading.top_3_priorities_vi
      : (grading.main_improvements_vi ?? []).map(
          (item) => item.action_tip_vi || item.title_vi
        );

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3">
      <div className="flex flex-wrap items-center gap-2">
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
          <p className="font-semibold text-foreground">Khuyến nghị cho học sinh</p>
          <ul className="mt-1 list-disc pl-4 text-muted-foreground">
            {recommendations.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
