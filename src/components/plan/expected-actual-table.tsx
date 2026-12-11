import { AlertTriangle } from "lucide-react";
import { AdjustmentSuggestionsCard } from "@/components/intake/adjustment-suggestions-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import type {
  DiffTone,
  SubjectComparisonResult,
} from "@/lib/progress-comparison";

const TONE_BADGE_MAP: Record<
  DiffTone,
  "default" | "secondary" | "destructive" | "outline"
> = {
  exceeded: "default",
  met: "secondary",
  warning: "outline",
  behind: "destructive",
  neutral: "outline",
};

export function ExpectedActualTable({
  subjectCode,
  currentPhaseName,
  comparison,
}: {
  subjectCode: string;
  currentPhaseName: string;
  comparison: SubjectComparisonResult;
}) {
  return (
    <div className="flex flex-col gap-4">
      {comparison.alerts.map((alert) => (
        <Alert
          key={alert.id}
          variant={alert.severity === "critical" ? "destructive" : "default"}
        >
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>{alert.title}</AlertTitle>
          <AlertDescription>{alert.description}</AlertDescription>
        </Alert>
      ))}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                So sánh <span translate="no">Expected vs Actual</span> —{" "}
                <span translate="no">{subjectCode}</span>
              </CardTitle>
              <CardDescription>
                Mốc đối chiếu: {currentPhaseName}. Chỉ tính các đánh giá đã{" "}
                <strong>Duyệt</strong> (không tính bản nháp AI).
              </CardDescription>
            </div>
            <Badge variant={TONE_BADGE_MAP[comparison.overallTone]}>
              {comparison.overallDiffLabel}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tham số</TableHead>
                  <TableHead translate="no">Expected</TableHead>
                  <TableHead translate="no">Actual</TableHead>
                  <TableHead>Kỳ trước</TableHead>
                  <TableHead>Chênh lệch</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {comparison.rows.map((row) => (
                  <TableRow key={row.parameterKey}>
                    <TableCell className="font-medium whitespace-normal">
                      {row.parameterLabel}
                    </TableCell>
                    <TableCell className="max-w-48 whitespace-normal text-xs tabular-nums text-muted-foreground">
                      {row.expected}
                    </TableCell>
                    <TableCell className="max-w-48 whitespace-normal text-xs font-medium tabular-nums text-foreground">
                      {row.actual}
                    </TableCell>
                    <TableCell className="max-w-40 whitespace-normal text-xs tabular-nums text-muted-foreground">
                      {row.previous}
                    </TableCell>
                    <TableCell>
                      <Badge variant={TONE_BADGE_MAP[row.diffTone]}>
                        {row.diffText}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {comparison.alerts.length > 0 || comparison.suggestions.length > 0 ? (
        <AdjustmentSuggestionsCard suggestions={comparison.suggestions} />
      ) : null}
    </div>
  );
}
