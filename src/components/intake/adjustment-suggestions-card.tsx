import { Lightbulb } from "lucide-react";
import type { AdjustmentSuggestion } from "@/lib/intake-suggestions";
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

export function AdjustmentSuggestionsCard({
  suggestions,
}: {
  suggestions: AdjustmentSuggestion[];
}) {
  return (
    <Card className="border-primary/30 bg-accent/40">
      <CardHeader>
        <div className="flex items-center gap-2 text-primary">
          <Lightbulb className="size-5" aria-hidden="true" />
          <CardTitle className="text-base">
            Gợi ý điều chỉnh lộ trình từ kết quả đầu vào
          </CardTitle>
        </div>
        <CardDescription>
          Hệ thống tự đối chiếu các chỉ số đầu vào Buổi 1 theo quy tắc sư phạm
          để bạn tham khảo điều chỉnh Phase 1–2.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {suggestions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có cảnh báo điều chỉnh đặc biệt. Có thể giữ nguyên lộ trình mặc
            định 5 phase.
          </p>
        ) : (
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mức</TableHead>
                  <TableHead>Tình huống đầu vào</TableHead>
                  <TableHead>Gợi ý điều chỉnh</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suggestions.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="align-top">
                      <Badge
                        variant={
                          item.priority === "high" ? "destructive" : "secondary"
                        }
                      >
                        {item.priority === "high" ? "Ưu tiên" : "Lưu ý"}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal align-top text-xs text-muted-foreground">
                      {item.condition}
                    </TableCell>
                    <TableCell className="whitespace-normal align-top text-sm font-medium text-foreground">
                      {item.recommendation}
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
