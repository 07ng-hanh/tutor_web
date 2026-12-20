"use client";

import { useState } from "react";
import { PhasePackSectionCard } from "@/components/plan/phase-pack-section-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PhaseStudyPack } from "@/lib/phase-study-pack";

const STATUS_LABELS: Record<PhaseStudyPack["status"], string> = {
  on_track: "Đúng tiến độ",
  delayed: "Chậm",
  completed: "Xong",
};

export function PhaseStudyPacksPanel({
  studentId,
  packs,
  initialPhaseNumber,
}: {
  studentId: string;
  packs: PhaseStudyPack[];
  initialPhaseNumber?: number | null;
}) {
  const defaultPhaseNumber = (() => {
    if (
      initialPhaseNumber &&
      packs.some((p) => p.phaseNumber === initialPhaseNumber)
    ) {
      return initialPhaseNumber;
    }
    const current = packs.find((p) => p.isCurrent);
    if (current) return current.phaseNumber;
    const withData = packs.find(
      (p) => p.vocab.items.length > 0 || p.grammar.items.length > 0
    );
    return withData?.phaseNumber ?? packs[0]?.phaseNumber ?? 1;
  })();

  const [selectedPhaseNumber, setSelectedPhaseNumber] =
    useState<number>(defaultPhaseNumber);

  if (packs.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chưa có Phase nào</CardTitle>
          <CardDescription>
            Hãy khởi tạo lộ trình môn học để xem phần tổng hợp Từ vựng &amp; Ngữ
            pháp theo từng Phase.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const activePack =
    packs.find((p) => p.phaseNumber === selectedPhaseNumber) ?? packs[0];
  if (!activePack) return null;

  const vocabQuestionCount =
    activePack.vocab.practiceSet?.questions.length ?? 0;
  const grammarStructureCount =
    activePack.grammar.practiceSet?.structures.length ?? 0;
  const grammarQuestionCount =
    activePack.grammar.practiceSet?.questions.length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Tổng hợp Từ vựng &amp; Ngữ pháp theo Phase
          </CardTitle>
          <CardDescription className="text-xs">
            Chọn từng Phase để xem 1 bảng tổng hợp, 1 list định dạng Quizlet và
            tải 2 file PDF (Bài tập + Đáp án) gộp từ tất cả các tuần có dữ liệu
            trong Phase đó.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {packs.map((pack) => {
              const isSelected = pack.phaseNumber === activePack.phaseNumber;
              return (
                <button
                  key={pack.phaseNumber}
                  type="button"
                  onClick={() => setSelectedPhaseNumber(pack.phaseNumber)}
                  className={`flex min-h-20 cursor-pointer flex-col items-start justify-between gap-1.5 rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-primary bg-accent text-accent-foreground ring-2 ring-primary/25"
                      : "bg-card text-foreground hover:bg-muted/60"
                  }`}
                >
                  <div className="flex w-full flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-semibold">
                      {pack.phaseName}
                    </span>
                    {pack.isCurrent ? (
                      <Badge variant="default" className="text-[10px]">
                        Hiện tại
                      </Badge>
                    ) : null}
                  </div>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {pack.dateRangeLabel || STATUS_LABELS[pack.status]}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
                    <span>TV: {pack.vocab.items.length}</span>
                    <span>·</span>
                    <span>NP: {pack.grammar.items.length}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <PhasePackSectionCard
          key={`vocab-${activePack.phaseNumber}`}
          studentId={studentId}
          phaseNumber={activePack.phaseNumber}
          kind="vocab"
          title={`1. Từ vựng — ${activePack.phaseName}`}
          termHeader="Từ gốc tiếng Anh"
          meaningHeader="Nghĩa tiếng Việt"
          emptyLabel="Chưa có từ vựng nào trong Phase này."
          items={activePack.vocab.items}
          itemWeeks={activePack.vocab.itemWeeks}
          practiceWeeks={activePack.vocab.practiceWeeks}
          practiceCountLabel={
            vocabQuestionCount > 0 ? `${vocabQuestionCount} câu MCQs` : null
          }
          practiceSummaryText={
            vocabQuestionCount > 0
              ? `PDF gộp ${vocabQuestionCount} câu trắc nghiệm A2+/B1 từ Tuần ${activePack.vocab.practiceWeeks.join(", ")}.`
              : null
          }
          quizletTabText={activePack.vocab.quizletTabText}
          quizletSemicolonText={activePack.vocab.quizletSemicolonText}
          hasPracticePdf={vocabQuestionCount > 0}
          missingPdfSessions={activePack.vocab.missingPdfSessions}
        />

        <PhasePackSectionCard
          key={`grammar-${activePack.phaseNumber}`}
          studentId={studentId}
          phaseNumber={activePack.phaseNumber}
          kind="grammar"
          title={`2. Ngữ pháp — ${activePack.phaseName}`}
          termHeader="Từ / Cấu trúc tiếng Anh"
          meaningHeader="Nghĩa / Giải thích tiếng Việt"
          emptyLabel="Chưa có điểm ngữ pháp nào trong Phase này."
          items={activePack.grammar.items}
          itemWeeks={activePack.grammar.itemWeeks}
          practiceWeeks={activePack.grammar.practiceWeeks}
          practiceCountLabel={
            grammarQuestionCount > 0
              ? `${grammarQuestionCount} câu BT`
              : null
          }
          practiceSummaryText={
            grammarQuestionCount > 0
              ? `PDF gộp ${grammarStructureCount} cấu trúc đúng và ${grammarQuestionCount} câu bài tập từ Tuần ${activePack.grammar.practiceWeeks.join(", ")}.`
              : null
          }
          quizletTabText={activePack.grammar.quizletTabText}
          quizletSemicolonText={activePack.grammar.quizletSemicolonText}
          hasPracticePdf={grammarQuestionCount > 0}
          missingPdfSessions={activePack.grammar.missingPdfSessions}
        />
      </div>
    </div>
  );
}
