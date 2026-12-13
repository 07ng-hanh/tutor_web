import { Download, FileJson, FileSpreadsheet } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function DataExportCard({
  studentId,
  studentCode,
}: {
  studentId?: string;
  studentCode?: string;
}) {
  const qs = studentId ? `&studentId=${encodeURIComponent(studentId)}` : "";
  const scopeLabel = studentCode
    ? `học sinh ${studentCode}`
    : "toàn bộ hệ thống";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Download className="size-4 text-primary" aria-hidden="true" />
          <CardTitle className="text-base">
            Xuất &amp; sao lưu dữ liệu ({scopeLabel})
          </CardTitle>
        </div>
        <CardDescription>
          Tải file sao lưu đầy đủ dạng JSON hoặc mở trực tiếp bằng Excel /
          Google Sheets qua định dạng CSV (UTF-8 tiếng Việt). Chỉ tài khoản chủ
          sở hữu đã đăng nhập mới tải được.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2">
        <a
          href={`/api/export?format=json${qs}`}
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <FileJson className="size-4" aria-hidden="true" />
          Xuất toàn bộ JSON
        </a>

        <a
          href={`/api/export?format=csv&scope=sessions${qs}`}
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <FileSpreadsheet className="size-4 text-primary" aria-hidden="true" />
          CSV Buổi học &amp; Ghi chú
        </a>

        <a
          href={`/api/export?format=csv&scope=vocab${qs}`}
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <FileSpreadsheet className="size-4 text-primary" aria-hidden="true" />
          CSV Từ vựng FSRS
        </a>

        <a
          href={`/api/export?format=csv&scope=errors${qs}`}
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <FileSpreadsheet className="size-4 text-primary" aria-hidden="true" />
          CSV Ngân hàng lỗi
        </a>

        <a
          href={`/api/export?format=csv&scope=tuition${qs}`}
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <FileSpreadsheet className="size-4 text-primary" aria-hidden="true" />
          CSV Học phí
        </a>
      </CardContent>
    </Card>
  );
}
