"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  CheckCircle2,
  ExternalLink,
  Search,
  Trash2,
} from "lucide-react";
import { deleteExamAction, getExamSignedUrlAction } from "@/app/actions/exams";
import { AssignExamDialog } from "@/components/exams/assign-exam-dialog";
import { ExamLabelDialog } from "@/components/exams/exam-label-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EXAM_SKILLS, EXAM_TYPES } from "@/lib/schemas/exam";
import type {
  ExamRow,
  ExamUsageRow,
  SessionRow,
  StudentRow,
  SubjectRow,
} from "@/lib/types/database";

interface ExamTableRow {
  exam: ExamRow;
  assignedStudentIds: string[];
  assignedLabels: string[];
  usagesCount: number;
  searchBlob: string;
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

const columnHelper = createColumnHelper<typeof features, ExamTableRow>();

export function ExamBankTable({
  exams,
  usages,
  students,
  subjects,
  sessions,
}: {
  exams: ExamRow[];
  usages: ExamUsageRow[];
  students: StudentRow[];
  subjects: SubjectRow[];
  sessions: SessionRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [skillFilter, setSkillFilter] = useState("ALL");
  const [onlyAnswerKey, setOnlyAnswerKey] = useState(false);
  const [unassignedForStudentId, setUnassignedForStudentId] = useState("");

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const rawRows: ExamTableRow[] = useMemo(() => {
    return exams
      .filter((exam) => {
        if (typeFilter !== "ALL" && exam.exam_type !== typeFilter) return false;
        if (skillFilter !== "ALL" && exam.skill !== skillFilter) return false;
        if (onlyAnswerKey && !exam.has_answer_key) return false;
        if (unassignedForStudentId) {
          const already = usages.some(
            (u) => u.exam_id === exam.id && u.student_id === unassignedForStudentId
          );
          if (already) return false;
        }
        return true;
      })
      .map((exam) => {
        const examUsages = usages.filter((u) => u.exam_id === exam.id);
        const assignedStudentIds = Array.from(
          new Set(examUsages.map((u) => u.student_id))
        );
        const assignedLabels = assignedStudentIds.map((id) => {
          const st = studentById.get(id);
          return st ? `${st.student_code} (${st.full_name})` : id;
        });

        const searchBlob = [
          exam.title,
          exam.exam_type,
          exam.skill,
          exam.question_type ?? "",
          exam.topic ?? "",
          exam.cefr_level ?? "",
          exam.notes ?? "",
          exam.file_name,
        ]
          .join(" ")
          .toLowerCase();

        return {
          exam,
          assignedStudentIds,
          assignedLabels,
          usagesCount: examUsages.length,
          searchBlob,
        };
      });
  }, [
    exams,
    usages,
    typeFilter,
    skillFilter,
    onlyAnswerKey,
    unassignedForStudentId,
    studentById,
  ]);

  function handleOpenFile(examId: string) {
    setError(null);
    startTransition(async () => {
      const res = await getExamSignedUrlAction(examId);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Không mở được tệp đề thi.");
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  function handleDelete(examId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteExamAction(examId);
      if (!res.ok) {
        setError(res.error ?? "Không xóa được đề thi.");
        return;
      }
      router.refresh();
    });
  }

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((row) => row.searchBlob, {
          id: "title",
          header: "Đề thi",
          cell: (info) => {
            const { exam } = info.row.original;
            return (
              <div className="flex max-w-xs flex-col gap-1 whitespace-normal py-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenFile(exam.id)}
                    className="inline-flex cursor-pointer items-center gap-1 text-left font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {exam.title}
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="outline" className="uppercase" translate="no">
                    {exam.file_type}
                  </Badge>
                  {exam.label_status === "draft" ? (
                    <Badge variant="secondary">Nhãn AI (chờ duyệt)</Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="size-3 text-primary" aria-hidden="true" />
                      Đã gắn nhãn
                    </Badge>
                  )}
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor((row) => `${row.exam.exam_type} ${row.exam.skill}`, {
          id: "labels",
          header: "Kỳ thi / Kỹ năng",
          cell: (info) => {
            const { exam } = info.row.original;
            return (
              <div className="flex flex-col gap-1 text-xs">
                <div className="flex flex-wrap gap-1">
                  <Badge variant="default" translate="no">
                    {exam.exam_type}
                  </Badge>
                  <Badge variant="secondary" translate="no">
                    {exam.skill}
                  </Badge>
                </div>
                {exam.question_type ? (
                  <span className="text-muted-foreground">
                    Dạng: {exam.question_type}
                  </span>
                ) : null}
              </div>
            );
          },
        }),
        columnHelper.accessor((row) => row.exam.cefr_level ?? "", {
          id: "meta",
          header: "CEFR / Chủ đề / Đáp án",
          cell: (info) => {
            const { exam } = info.row.original;
            return (
              <div className="flex max-w-xs flex-col gap-1 whitespace-normal text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {exam.cefr_level ? (
                    <Badge variant="outline" translate="no">
                      {exam.cefr_level}
                    </Badge>
                  ) : null}
                  {exam.duration_minutes ? (
                    <span className="tabular-nums text-muted-foreground">
                      {exam.duration_minutes} phút
                    </span>
                  ) : null}
                  {exam.has_answer_key ? (
                    <Badge variant="secondary">Có đáp án</Badge>
                  ) : (
                    <span className="text-muted-foreground">Chưa có đáp án</span>
                  )}
                </div>
                {exam.topic ? (
                  <span className="text-muted-foreground">
                    Chủ đề: {exam.topic}
                  </span>
                ) : null}
              </div>
            );
          },
        }),
        columnHelper.accessor((row) => row.usagesCount, {
          id: "assigned",
          header: "Đã giao cho",
          cell: (info) => {
            const { assignedLabels } = info.row.original;
            return assignedLabels.length === 0 ? (
              <span className="text-xs text-muted-foreground">Chưa giao ai</span>
            ) : (
              <div className="flex flex-wrap gap-1">
                {assignedLabels.map((lbl) => (
                  <Badge key={lbl} variant="outline" className="text-[11px]">
                    {lbl}
                  </Badge>
                ))}
              </div>
            );
          },
        }),
        columnHelper.display({
          id: "actions",
          header: "Thao tác",
          cell: (info) => {
            const { exam } = info.row.original;
            return (
              <div className="flex flex-wrap items-center gap-1.5">
                <AssignExamDialog
                  exam={exam}
                  students={students}
                  subjects={subjects}
                  sessions={sessions}
                  usages={usages}
                />
                <ExamLabelDialog exam={exam} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  onClick={() => handleDelete(exam.id)}
                  aria-label={`Xóa đề ${exam.title}`}
                  className="size-9 cursor-pointer text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            );
          },
        }),
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [students, subjects, sessions, usages, isPending]
  );

  const table = useTable({
    features,
    columns,
    data: rawRows,
    state: { globalFilter, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Tìm toàn văn trong kho đề"
            placeholder="Tìm tên đề, dạng bài, chủ đề…"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="h-10 pl-9"
          />
        </div>

        <select
          aria-label="Lọc theo kỳ thi"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="ALL">Tất cả kỳ thi</option>
          {EXAM_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo kỹ năng"
          value={skillFilter}
          onChange={(e) => setSkillFilter(e.target.value)}
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="ALL">Tất cả kỹ năng</option>
          {EXAM_SKILLS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc đề chưa giao cho học sinh"
          value={unassignedForStudentId}
          onChange={(e) => setUnassignedForStudentId(e.target.value)}
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">Tất cả trạng thái giao đề</option>
          {students.map((st) => (
            <option key={st.id} value={st.id}>
              Chưa giao cho {st.full_name} ({st.student_code})
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs text-foreground">
          <Checkbox
            checked={onlyAnswerKey}
            onCheckedChange={(val) => setOnlyAnswerKey(Boolean(val))}
          />
          <span>Chỉ hiện đề có đáp án / Answer key</span>
        </label>
        <p className="text-xs tabular-nums text-muted-foreground">
          Đang hiển thị {rows.length} / {exams.length} đề thi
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
                          <ArrowUpDown
                            className="size-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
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
                  Chưa có đề thi nào khớp bộ lọc. Bấm &ldquo;Tải đề lên kho&rdquo;
                  ở góc trên để thêm đề.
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
