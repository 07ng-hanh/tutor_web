"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Search, Trash2 } from "lucide-react";
import { deleteExamAction, getExamSignedUrlAction } from "@/app/actions/exams";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  EXAM_CEFR_LEVELS,
  EXAM_FOUR_SKILLS,
  type ExamFourSkill,
} from "@/lib/schemas/exam";
import type { ExamRow } from "@/lib/types/database";

const SKILL_SECTION_LABELS: Record<ExamFourSkill, string> = {
  Reading: "Reading (R)",
  Listening: "Listening (L)",
  Speaking: "Speaking (S)",
  Writing: "Writing (W)",
};

function normalizeToFourSkill(rawSkill: string): ExamFourSkill | null {
  const normalized = rawSkill.trim().toLowerCase();
  if (normalized === "r" || normalized === "reading") return "Reading";
  if (normalized === "l" || normalized === "listening") return "Listening";
  if (normalized === "s" || normalized === "speaking") return "Speaking";
  if (normalized === "w" || normalized === "writing") return "Writing";
  return null;
}

export function ExamBankTable({ exams }: { exams: ExamRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [skillFilter, setSkillFilter] = useState<"ALL" | ExamFourSkill>("ALL");
  const [cefrFilter, setCefrFilter] = useState<string>("ALL");

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exams.filter((exam) => {
      const canonicalSkill = normalizeToFourSkill(exam.skill);
      if (skillFilter !== "ALL" && canonicalSkill !== skillFilter) {
        return false;
      }
      if (cefrFilter !== "ALL") {
        const examCefr = (exam.cefr_level ?? "").trim().toUpperCase();
        if (!examCefr.includes(cefrFilter.toUpperCase())) {
          return false;
        }
      }
      if (q) {
        const hay = `${exam.title} ${exam.file_name} ${exam.notes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exams, skillFilter, cefrFilter, searchQuery]);

  const activeSkills =
    skillFilter === "ALL" ? EXAM_FOUR_SKILLS : [skillFilter];

  const otherExams = useMemo(
    () =>
      skillFilter === "ALL"
        ? filteredExams.filter((e) => normalizeToFourSkill(e.skill) === null)
        : [],
    [filteredExams, skillFilter]
  );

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
    if (confirmDeleteId !== examId) {
      setConfirmDeleteId(examId);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await deleteExamAction(examId);
      if (!res.ok) {
        setError(res.error ?? "Không xóa được đề thi.");
        return;
      }
      setConfirmDeleteId(null);
      router.refresh();
    });
  }

  function renderSkillTable(title: string, items: ExamRow[]) {
    return (
      <div key={title} className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {title}{" "}
            <span className="font-normal text-muted-foreground">
              ({items.length})
            </span>
          </h2>
        </div>

        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Đề thi (bấm để mở file)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell className="py-5 text-center text-xs text-muted-foreground">
                    Chưa có file nào thuộc {title}.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((exam) => {
                  const isConfirming = confirmDeleteId === exam.id;
                  return (
                    <TableRow key={exam.id}>
                      <TableCell className="whitespace-normal">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleOpenFile(exam.id)}
                              className="inline-flex cursor-pointer items-center gap-1.5 text-left text-sm font-semibold text-primary underline-offset-4 hover:underline"
                            >
                              <span>{exam.title}</span>
                              <ExternalLink
                                className="size-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            </button>
                            {exam.cefr_level ? (
                              <Badge variant="outline" translate="no">
                                {exam.cefr_level}
                              </Badge>
                            ) : null}
                            <Badge
                              variant="secondary"
                              className="uppercase"
                              translate="no"
                            >
                              {exam.file_type}
                            </Badge>
                          </div>

                          <Button
                            type="button"
                            variant={isConfirming ? "destructive" : "ghost"}
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleDelete(exam.id)}
                            aria-label={`Xóa đề ${exam.title}`}
                            className="h-8 cursor-pointer px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            {isConfirming ? (
                              <span className="ml-1">Xác nhận xóa</span>
                            ) : null}
                          </Button>
                        </div>
                        {exam.notes ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {exam.notes}
                          </p>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Tìm tên đề thi"
            placeholder="Tìm theo tên đề…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 pl-9"
          />
        </div>

        <select
          aria-label="Lọc theo kỹ năng"
          value={skillFilter}
          onChange={(e) =>
            setSkillFilter(e.target.value as "ALL" | ExamFourSkill)
          }
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground"
        >
          <option value="ALL">Tất cả 4 kỹ năng (R, L, S, W)</option>
          {EXAM_FOUR_SKILLS.map((skill) => (
            <option key={skill} value={skill}>
              {SKILL_SECTION_LABELS[skill]}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo độ khó CEFR"
          value={cefrFilter}
          onChange={(e) => setCefrFilter(e.target.value)}
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground"
        >
          <option value="ALL">Tất cả độ khó (CEFR)</option>
          {EXAM_CEFR_LEVELS.map((lv) => (
            <option key={lv} value={lv}>
              CEFR {lv}
            </option>
          ))}
        </select>
      </div>

      <p className="text-xs tabular-nums text-muted-foreground">
        Đang hiển thị {filteredExams.length} / {exams.length} tệp đề theo 4 kỹ
        năng R, L, S, W
      </p>

      <div className="flex flex-col gap-5">
        {activeSkills.map((skill) =>
          renderSkillTable(
            SKILL_SECTION_LABELS[skill],
            filteredExams.filter((e) => normalizeToFourSkill(e.skill) === skill)
          )
        )}
        {otherExams.length > 0
          ? renderSkillTable("Đề chưa phân vào R/L/S/W", otherExams)
          : null}
      </div>
    </div>
  );
}
