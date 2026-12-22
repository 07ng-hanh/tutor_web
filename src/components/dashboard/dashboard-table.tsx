"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  CheckSquare,
  ClipboardCheck,
  FileEdit,
  Search,
} from "lucide-react";
import type { DashboardRowData } from "@/lib/queries/tutor-data";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

const columnHelper = createColumnHelper<typeof features, DashboardRowData>();

const PHASE_STATUS_MAP: Record<
  DashboardRowData["phaseStatus"],
  { label: string; variant: "default" | "secondary" | "destructive" }
> = {
  on_track: { label: "Đúng tiến độ", variant: "secondary" },
  delayed: { label: "Chậm tiến độ", variant: "destructive" },
  completed: { label: "Xong", variant: "default" },
};

export function DashboardTable({ data }: { data: DashboardRowData[] }) {
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor(
          (row) => `${row.studentName} ${row.studentCode}`,
          {
            id: "student",
            header: "Học sinh",
            cell: (info) => {
              const row = info.row.original;
              return (
                <div className="flex flex-col gap-1 py-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/students/${row.studentId}`}
                      className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                    >
                      {row.studentName}
                    </Link>
                    <Badge variant="outline" translate="no">
                      {row.studentCode}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    4 kỹ năng · B1 Preliminary
                    {row.targetLevel ? ` · Mục tiêu ${row.targetLevel}` : ""}
                  </div>
                </div>
              );
            },
          }
        ),
        columnHelper.accessor("latestSessionLabel", {
          header: "Buổi gần nhất",
          cell: (info) => (
            <span className="text-sm tabular-nums text-foreground">
              {info.getValue()}
            </span>
          ),
        }),
        columnHelper.accessor("currentPhaseName", {
          header: "Phase hiện tại",
          cell: (info) => {
            const row = info.row.original;
            const statusInfo = PHASE_STATUS_MAP[row.phaseStatus];
            return (
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-foreground">
                  {info.getValue()}
                </span>
                <Badge variant={statusInfo.variant} className="w-fit">
                  {statusInfo.label}
                </Badge>
              </div>
            );
          },
        }),
        columnHelper.accessor("strengthsPreview", {
          header: "Điểm làm tốt",
          cell: (info) => {
            const row = info.row.original;
            return (
              <p
                className={`max-w-xs whitespace-normal text-xs leading-relaxed ${
                  row.hasApprovedData
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {info.getValue()}
              </p>
            );
          },
        }),
        columnHelper.accessor("improvementsPreview", {
          header: "Cần tập trung cải thiện",
          cell: (info) => {
            const row = info.row.original;
            return (
              <p
                className={`max-w-xs whitespace-normal text-xs leading-relaxed ${
                  row.hasApprovedData
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {info.getValue()}
              </p>
            );
          },
        }),
        columnHelper.accessor(
          (row) => row.pendingHomeworkCount + row.draftCount,
          {
            id: "pending",
            header: "Chờ xử lý",
            cell: (info) => {
              const row = info.row.original;
              return (
                <div className="flex flex-col gap-1 text-xs tabular-nums text-muted-foreground">
                  <span>{row.pendingHomeworkCount} bài chưa nộp</span>
                  {row.draftCount > 0 && row.latestDraftSessionId ? (
                    <Link
                      href={`/students/${row.studentId}/sessions/${row.latestDraftSessionId}/review`}
                      className="inline-flex w-fit items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      <CheckSquare className="size-3.5" aria-hidden="true" />
                      {row.draftCount} nháp chờ duyệt
                    </Link>
                  ) : (
                    <span>{row.draftCount} nháp chờ duyệt</span>
                  )}
                </div>
              );
            },
          }
        ),
        columnHelper.display({
          id: "actions",
          header: "Thao tác",
          cell: (info) => {
            const row = info.row.original;
            const sessionHref = row.latestSessionId
              ? `/students/${row.studentId}/sessions/${row.latestSessionId}`
              : `/students/${row.studentId}`;

            return (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/students/${row.studentId}/intake`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <ClipboardCheck className="size-3.5 text-primary" aria-hidden="true" />
                  Đầu vào
                </Link>
                <Link
                  href={sessionHref}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <FileEdit className="size-3.5" aria-hidden="true" />
                  Ghi chú
                </Link>
              </div>
            );
          },
        }),
      ]),
    []
  );

  const table = useTable({
    features,
    columns,
    data,
    state: { globalFilter, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Lọc học sinh"
            placeholder="Tìm tên hoặc mã học sinh…"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="h-10 pl-9"
          />
        </div>
        <p className="text-xs tabular-nums text-muted-foreground">
          Đang hiển thị {rows.length} học sinh
        </p>
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex cursor-pointer items-center gap-1 font-medium text-foreground hover:text-primary"
                        >
                          <table.FlexRender header={header} />
                          <ArrowUpDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  Không có dòng nào khớp bộ lọc.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
