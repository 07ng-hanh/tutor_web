import Link from "next/link";
import { ClipboardCheck, ClipboardEdit, FileText } from "lucide-react";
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
import { formatIsoDateVN } from "@/lib/date-utils";
import type { FourSkillsSummary } from "@/lib/four-skills-summary";

export function FourSkillsFocusPanel({
  summary,
  studentId,
  latestSessionId,
}: {
  summary: FourSkillsSummary;
  studentId: string;
  latestSessionId: string | null;
}) {
  const updatedDateText = summary.latestAssessmentDate
    ? formatIsoDateVN(summary.latestAssessmentDate.slice(0, 10))
    : null;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base">
              Trọng tâm 4 kỹ năng (Nghe · Nói · Đọc · Viết)
            </CardTitle>
            <Badge variant="secondary">Bài tập B1 Preliminary</Badge>
          </div>
          <CardDescription>
            Chỉ tập trung vào những điểm làm tốt và những điểm cần tập trung cải
            thiện từ các đánh giá và bài Writing đã duyệt.
            {updatedDateText ? ` Cập nhật gần nhất: ${updatedDateText}.` : ""}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/students/${studentId}?tab=reports`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            <FileText className="size-3.5 text-primary" aria-hidden="true" />
            Báo cáo 2 tuần A4
          </Link>
        </div>
      </CardHeader>

      <CardContent>
        {!summary.hasApprovedData ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed bg-muted/20 p-5">
            <p className="text-sm text-muted-foreground">
              Chưa có dữ liệu đánh giá đã duyệt cho 4 kỹ năng. Hãy hoàn thành
              đánh giá đầu vào hoặc duyệt ghi chú buổi học để tổng hợp điểm làm
              tốt và điểm cần cải thiện.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/students/${studentId}/intake`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <ClipboardCheck className="size-4" aria-hidden="true" />
                Mở đánh giá đầu vào
              </Link>
              {latestSessionId ? (
                <Link
                  href={`/students/${studentId}/sessions/${latestSessionId}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <ClipboardEdit className="size-4 text-primary" aria-hidden="true" />
                  Mở buổi học gần nhất
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-40">Kỹ năng</TableHead>
                  <TableHead className="w-[42%]">Điểm làm tốt</TableHead>
                  <TableHead>Điểm cần tập trung cải thiện</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.rows.map((row) => (
                  <TableRow key={row.skill}>
                    <TableCell className="align-top font-semibold whitespace-normal text-foreground">
                      {row.label}
                    </TableCell>
                    <TableCell className="align-top whitespace-normal">
                      {row.strengths.length > 0 ? (
                        <ul className="list-disc space-y-1 pl-4 text-sm leading-snug text-foreground">
                          {row.strengths.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top whitespace-normal">
                      {row.improvements.length > 0 ? (
                        <ul className="list-disc space-y-1 pl-4 text-sm leading-snug text-foreground">
                          {row.improvements.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
