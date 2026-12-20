"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  ClipboardCopy,
  FileCheck2,
  FileDown,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type {
  MissingPdfSessionRef,
  PhasePackItemRow,
} from "@/lib/phase-study-pack";

export function PhasePackSectionCard({
  studentId,
  phaseNumber,
  kind,
  title,
  termHeader,
  meaningHeader,
  emptyLabel,
  items,
  itemWeeks,
  practiceWeeks,
  practiceCountLabel,
  practiceSummaryText,
  quizletTabText,
  quizletSemicolonText,
  hasPracticePdf,
  missingPdfSessions,
}: {
  studentId: string;
  phaseNumber: number;
  kind: "vocab" | "grammar";
  title: string;
  termHeader: string;
  meaningHeader: string;
  emptyLabel: string;
  items: PhasePackItemRow[];
  itemWeeks: number[];
  practiceWeeks: number[];
  practiceCountLabel: string | null;
  practiceSummaryText: string | null;
  quizletTabText: string;
  quizletSemicolonText: string;
  hasPracticePdf: boolean;
  missingPdfSessions: MissingPdfSessionRef[];
}) {
  const [quizletFormat, setQuizletFormat] = useState<"tab" | "semicolon">(
    "tab"
  );
  const [copied, setCopied] = useState(false);

  const activeListText =
    quizletFormat === "tab" ? quizletTabText : quizletSemicolonText;
  const pdfBaseUrl = `/api/students/${studentId}/phases/${phaseNumber}/${kind}-pdf`;

  async function handleCopy() {
    if (!activeListText) return;
    await navigator.clipboard.writeText(activeListText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription className="text-xs">
              {itemWeeks.length > 0
                ? `Bảng & list tổng hợp từ Tuần ${itemWeeks.join(", ")}.`
                : "Chưa có dữ liệu trong Phase này."}
              {practiceWeeks.length > 0
                ? ` File PDF tổng hợp từ Tuần ${practiceWeeks.join(", ")}.`
                : ""}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="tabular-nums text-[11px]">
              {items.length} mục
            </Badge>
            {practiceCountLabel ? (
              <Badge variant="outline" className="tabular-nums text-[11px]">
                {practiceCountLabel}
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {hasPracticePdf ? (
            <>
              <a
                href={`${pdfBaseUrl}?type=exercises`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "default",
                  size: "sm",
                  className: "min-h-10 cursor-pointer text-xs",
                })}
              >
                <FileDown data-icon="inline-start" aria-hidden="true" />
                PDF Bài tập tổng hợp
              </a>
              <a
                href={`${pdfBaseUrl}?type=answers`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "min-h-10 cursor-pointer text-xs",
                })}
              >
                <FileCheck2 data-icon="inline-start" aria-hidden="true" />
                PDF Đáp án tổng hợp
              </a>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">
              Chưa có bài tập PDF nào của các tuần trong Phase này.
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {missingPdfSessions.length > 0 ? (
          <Alert>
            <AlertDescription className="text-xs">
              Các buổi có dữ liệu nhưng chưa tạo PDF bài tập:{" "}
              {missingPdfSessions.map((ref, idx) => (
                <span key={ref.sessionId}>
                  {idx > 0 ? ", " : ""}
                  <Link
                    href={`/students/${studentId}/sessions/${ref.sessionId}`}
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    Tuần {ref.weekNumber} (Buổi {ref.sessionNumber})
                  </Link>
                </span>
              ))}
              .
            </AlertDescription>
          </Alert>
        ) : null}

        {practiceSummaryText ? (
          <p className="rounded-lg border bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
            {practiceSummaryText}
          </p>
        ) : null}

        {/* 1. Bảng tổng hợp HTML (Zero charts) */}
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold text-foreground">
            Bảng tổng hợp ({items.length})
          </p>
          <div className="max-h-72 overflow-y-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{termHeader}</TableHead>
                  <TableHead>{meaningHeader}</TableHead>
                  <TableHead className="w-20">Tuần</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="py-4 text-center text-xs text-muted-foreground"
                    >
                      {emptyLabel}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((row, idx) => (
                    <TableRow key={`${row.term}-${idx}`}>
                      <TableCell
                        className="whitespace-normal text-xs font-medium"
                        translate="no"
                      >
                        {row.term}
                      </TableCell>
                      <TableCell className="whitespace-normal text-xs">
                        {row.meaningVi || "—"}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs text-muted-foreground">
                        T{row.weekNumber}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* 2. Danh sách copy format Quizlet */}
        {items.length > 0 ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor={`quizlet-${kind}-${phaseNumber}`} className="text-xs font-semibold">
                List format Quizlet
              </Label>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={quizletFormat === "tab" ? "secondary" : "outline"}
                  onClick={() => setQuizletFormat("tab")}
                  className="h-8 cursor-pointer px-2.5 text-xs"
                >
                  Tab / dòng
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={quizletFormat === "semicolon" ? "secondary" : "outline"}
                  onClick={() => setQuizletFormat("semicolon")}
                  className="h-8 cursor-pointer px-2.5 text-xs"
                >
                  Dấu , và ;
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopy}
                  className="h-8 cursor-pointer px-2.5 text-xs"
                >
                  {copied ? (
                    <>
                      <Check data-icon="inline-start" aria-hidden="true" />
                      Đã copy
                    </>
                  ) : (
                    <>
                      <ClipboardCopy
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>
            <Textarea
              id={`quizlet-${kind}-${phaseNumber}`}
              rows={4}
              readOnly
              value={activeListText}
              className="font-mono text-xs"
            />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
