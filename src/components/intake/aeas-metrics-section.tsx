"use client";

import { Plus, Trash2 } from "lucide-react";
import type { AeasMetrics } from "@/lib/schemas/assessment";
import { CsvTextInput } from "@/components/intake/csv-text-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function AeasMetricsSection({
  value,
  onChange,
  hideLearningStyle = false,
}: {
  value: AeasMetrics;
  onChange: (next: AeasMetrics) => void;
  hideLearningStyle?: boolean;
}) {
  function updateSectionRow(
    index: number,
    patch: Partial<AeasMetrics["scoreBySection"][number]>
  ) {
    const updated = value.scoreBySection.map((row, idx) =>
      idx === index ? { ...row, ...patch } : row
    );
    onChange({ ...value, scoreBySection: updated });
  }

  function addSectionRow() {
    onChange({
      ...value,
      scoreBySection: [
        ...value.scoreBySection,
        { section: "Custom section", correct: 0, total: 10, durationMinutes: null },
      ],
    });
  }

  function removeSectionRow(index: number) {
    onChange({
      ...value,
      scoreBySection: value.scoreBySection.filter((_, idx) => idx !== index),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Tham số môn <span translate="no">AEAS</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {/* 1. AEAS Question Types */}
        <section className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="aeas-familiar">Dạng bài đã quen</Label>
            <CsvTextInput
              id="aeas-familiar"
              value={value.questionTypes.familiarTypes}
              onChange={(familiarTypes) =>
                onChange({
                  ...value,
                  questionTypes: {
                    ...value.questionTypes,
                    familiarTypes,
                  },
                })
              }
              placeholder="Synonym matching, Short MCQ…"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="aeas-weak">Dạng sai nhiều</Label>
            <CsvTextInput
              id="aeas-weak"
              value={value.questionTypes.weakTypes}
              onChange={(weakTypes) =>
                onChange({
                  ...value,
                  questionTypes: {
                    ...value.questionTypes,
                    weakTypes,
                  },
                })
              }
              placeholder="Cloze passage, Inference, Essay…"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="aeas-pacing">Tốc độ làm bài</Label>
            <select
              id="aeas-pacing"
              value={value.questionTypes.pacingNote}
              onChange={(e) =>
                onChange({
                  ...value,
                  questionTypes: {
                    ...value.questionTypes,
                    pacingNote: e.target.value as AeasMetrics["questionTypes"]["pacingNote"],
                  },
                })
              }
              className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="slow">Chậm (Slow — thiếu giờ)</option>
              <option value="moderate">Trung bình (Moderate)</option>
              <option value="fast">Nhanh (Fast — dư giờ soát bài)</option>
            </select>
          </div>
        </section>

        {/* 2. Score by Section Table */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              <span translate="no">Score by section</span> (Số câu đúng / tổng &amp; thời gian)
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addSectionRow}
              className="min-h-9 cursor-pointer"
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              Thêm phần
            </Button>
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Phần thi (Section)</TableHead>
                  <TableHead className="w-24">Đúng</TableHead>
                  <TableHead className="w-24">Tổng</TableHead>
                  <TableHead className="w-28">Phút</TableHead>
                  <TableHead className="w-12">Xóa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {value.scoreBySection.map((row, idx) => (
                  <TableRow key={`${row.section}-${idx}`}>
                    <TableCell>
                      <Input
                        aria-label={`Tên phần ${idx + 1}`}
                        value={row.section}
                        onChange={(e) =>
                          updateSectionRow(idx, { section: e.target.value })
                        }
                        className="h-10 min-w-28"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        aria-label={`Số câu đúng ${row.section}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={row.correct}
                        onChange={(e) =>
                          updateSectionRow(idx, {
                            correct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="h-10 tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        aria-label={`Tổng số câu ${row.section}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={row.total}
                        onChange={(e) =>
                          updateSectionRow(idx, {
                            total: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="h-10 tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        aria-label={`Thời gian làm ${row.section} (phút)`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={row.durationMinutes ?? ""}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          updateSectionRow(idx, {
                            durationMinutes: raw === "" ? null : Number(raw),
                          });
                        }}
                        placeholder="20…"
                        className="h-10 tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Xóa phần ${row.section}`}
                        onClick={() => removeSectionRow(idx)}
                        disabled={value.scoreBySection.length <= 1}
                        className="cursor-pointer"
                      >
                        <Trash2 className="size-4 text-muted-foreground" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        {/* 3. Learning style in AEAS (ẩn khi đã hiện chung trong phần ESL) */}
        {!hideLearningStyle ? (
          <section className="max-w-xs">
            <Label htmlFor="aeas-attention">
              Thời gian tập trung khi luyện đề AEAS (phút)
            </Label>
            <Input
              id="aeas-attention"
              type="number"
              inputMode="numeric"
              min={5}
              max={180}
              value={value.learningStyle.attentionSpanMinutes ?? ""}
              onChange={(e) => {
                const raw = e.target.value.trim();
                onChange({
                  ...value,
                  learningStyle: {
                    ...value.learningStyle,
                    attentionSpanMinutes: raw === "" ? null : Number(raw),
                  },
                });
              }}
              placeholder="25…"
              className="mt-1.5 h-11"
            />
          </section>
        ) : null}
      </CardContent>
    </Card>
  );
}
