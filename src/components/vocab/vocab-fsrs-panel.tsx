"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, Layers, Plus, Trash2 } from "lucide-react";
import {
  bulkAddVocabCardsAction,
  createVocabCardAction,
  deleteVocabCardAction,
  reviewVocabCardAction,
} from "@/app/actions/vocab";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { VocabQuizDialog } from "@/components/vocab/vocab-quiz-dialog";
import { formatIsoDateVN } from "@/lib/date-utils";
import type { SubjectRow, VocabCardRow } from "@/lib/types/database";
import {
  isVocabCardDue,
  previewVocabIntervals,
  type FsrsRatingNumber,
} from "@/lib/vocab/fsrs-engine";

export function VocabFsrsPanel({
  studentId,
  sessionId,
  subjects,
  cards,
  compact = false,
}: {
  studentId: string;
  sessionId?: string | null;
  subjects: SubjectRow[];
  cards: VocabCardRow[];
  compact?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);

  const [word, setWord] = useState("");
  const [meaningVi, setMeaningVi] = useState("");
  const [exampleSentence, setExampleSentence] = useState("");
  const [cefrLevel, setCefrLevel] = useState("B1");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");

  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState("");

  const dueCards = cards.filter((c) => isVocabCardDue(c));
  const activeCard = dueCards[0];
  const intervals = activeCard ? previewVocabIntervals(activeCard) : null;

  function handleReview(cardId: string, rating: FsrsRatingNumber) {
    setError(null);
    setInfoMsg(null);
    startTransition(async () => {
      const res = await reviewVocabCardAction({ cardId, studentId, rating });
      if (!res.ok) {
        setError(res.error ?? "Không cập nhật được thẻ FSRS.");
        return;
      }
      setRevealedCardId(null);
      setInfoMsg(
        `Đã lên lịch ôn lại thẻ sau ${res.nextIntervalLabel ?? "khoảng mới"}.`
      );
      router.refresh();
    });
  }

  function handleAddSingle(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    startTransition(async () => {
      const res = await createVocabCardAction({
        studentId,
        subjectId: subjectId || null,
        sessionId: sessionId ?? null,
        word,
        meaningVi,
        exampleSentence,
        cefrLevel,
      });
      if (!res.ok) {
        setError(res.error ?? "Không thêm được từ mới.");
        return;
      }
      setWord("");
      setMeaningVi("");
      setExampleSentence("");
      setInfoMsg("Đã thêm thẻ từ vựng mới vào bộ FSRS.");
      router.refresh();
    });
  }

  function handleAddBulk(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const items = lines
      .map((line) => {
        const parts = line.split("|").map((p) => p.trim());
        return {
          word: parts[0] ?? "",
          meaningVi: parts[1] ?? "",
          exampleSentence: parts[2] ?? "",
        };
      })
      .filter((it) => it.word.length > 0 && it.meaningVi.length > 0);

    if (items.length === 0) {
      setError("Nhập mỗi dòng theo mẫu: word | nghĩa tiếng Việt | câu ví dụ");
      return;
    }

    startTransition(async () => {
      const res = await bulkAddVocabCardsAction({
        studentId,
        subjectId: subjectId || null,
        sessionId: sessionId ?? null,
        items,
      });
      if (!res.ok) {
        setError(res.error ?? "Không thêm được danh sách từ.");
        return;
      }
      setBulkText("");
      setBulkMode(false);
      setInfoMsg(
        `Đã thêm ${res.insertedCount ?? 0} từ mới (bỏ qua ${
          res.skippedCount ?? 0
        } từ đã có).`
      );
      router.refresh();
    });
  }

  function handleDelete(cardId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteVocabCardAction({ cardId, studentId });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được thẻ.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Layers className="size-5 text-primary" aria-hidden="true" />
              <CardTitle className="text-base">
                Ôn từ lặp lại ngắt quãng (FSRS) · {dueCards.length} thẻ đến hạn
              </CardTitle>
            </div>
            <CardDescription>
              Tổng {cards.length} thẻ đã lưu. Thuật toán ts-fsrs tự chọn thời
              điểm ôn lại tối ưu cho từng từ.
            </CardDescription>
          </div>

          <VocabQuizDialog
            studentId={studentId}
            sessionId={sessionId}
            cards={cards}
          />
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {infoMsg ? (
            <Alert>
              <AlertDescription>{infoMsg}</AlertDescription>
            </Alert>
          ) : null}

          {activeCard ? (
            <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-accent/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Còn {dueCards.length} thẻ đến hạn ôn hôm nay
                </span>
                <div className="flex gap-1.5">
                  {activeCard.cefr_level ? (
                    <Badge variant="outline" translate="no">
                      {activeCard.cefr_level}
                    </Badge>
                  ) : null}
                  <Badge variant="secondary" className="tabular-nums">
                    Lượt ôn: {activeCard.fsrs_reps}
                  </Badge>
                </div>
              </div>

              <div>
                <p className="text-2xl font-bold text-foreground" translate="no">
                  {activeCard.word}
                </p>
                {activeCard.example_sentence ? (
                  <p
                    className="mt-1 text-sm italic text-muted-foreground"
                    translate="no"
                  >
                    &ldquo;{activeCard.example_sentence}&rdquo;
                  </p>
                ) : null}
              </div>

              {revealedCardId !== activeCard.id ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRevealedCardId(activeCard.id)}
                  className="min-h-11 w-fit cursor-pointer"
                >
                  <Eye data-icon="inline-start" aria-hidden="true" />
                  Xem nghĩa &amp; chấm mức nhớ
                </Button>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="rounded-lg border bg-background px-3 py-2.5 text-sm font-semibold text-primary">
                    {activeCard.meaning_vi}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={isPending}
                      onClick={() => handleReview(activeCard.id, 1)}
                      className="min-h-11 flex-col gap-0.5 py-2 cursor-pointer"
                    >
                      <span className="text-xs font-semibold">Quên</span>
                      <span className="text-[10px] opacity-90">
                        {intervals?.[1] ?? ""}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handleReview(activeCard.id, 2)}
                      className="min-h-11 flex-col gap-0.5 py-2 cursor-pointer"
                    >
                      <span className="text-xs font-semibold">Khó</span>
                      <span className="text-[10px] text-muted-foreground">
                        {intervals?.[2] ?? ""}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() => handleReview(activeCard.id, 3)}
                      className="min-h-11 flex-col gap-0.5 py-2 cursor-pointer"
                    >
                      <span className="text-xs font-semibold">Tốt</span>
                      <span className="text-[10px] text-muted-foreground">
                        {intervals?.[3] ?? ""}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="default"
                      disabled={isPending}
                      onClick={() => handleReview(activeCard.id, 4)}
                      className="min-h-11 flex-col gap-0.5 py-2 cursor-pointer"
                    >
                      <span className="text-xs font-semibold">Dễ</span>
                      <span className="text-[10px] opacity-90">
                        {intervals?.[4] ?? ""}
                      </span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-lg border bg-muted/25 px-3 py-3 text-sm text-muted-foreground">
              Không có thẻ từ vựng nào quá hạn cần ôn ngay lúc này.
            </p>
          )}

          <div className="flex flex-col gap-3 rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">
                Thêm từ mới của buổi học vào thẻ
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setBulkMode((v) => !v)}
                className="min-h-8 cursor-pointer text-xs"
              >
                {bulkMode ? "Chế độ nhập 1 từ" : "Nhập nhanh nhiều dòng"}
              </Button>
            </div>

            {!bulkMode ? (
              <form onSubmit={handleAddSingle} className="grid gap-2 sm:grid-cols-4">
                <Input
                  value={word}
                  onChange={(e) => setWord(e.target.value)}
                  placeholder="Word (English)"
                  aria-label="Từ tiếng Anh"
                  required
                  className="h-10"
                />
                <Input
                  value={meaningVi}
                  onChange={(e) => setMeaningVi(e.target.value)}
                  placeholder="Nghĩa tiếng Việt"
                  aria-label="Nghĩa tiếng Việt"
                  required
                  className="h-10"
                />
                <Input
                  value={exampleSentence}
                  onChange={(e) => setExampleSentence(e.target.value)}
                  placeholder="Câu ví dụ (tùy chọn)"
                  aria-label="Câu ví dụ"
                  className="h-10"
                />
                <div className="flex gap-1.5">
                  <select
                    aria-label="Môn học"
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="h-10 w-24 rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    <option value="">Chung</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={cefrLevel}
                    onChange={(e) => setCefrLevel(e.target.value)}
                    aria-label="CEFR"
                    placeholder="B1"
                    className="h-10 w-16"
                  />
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="h-10 flex-1 cursor-pointer text-xs"
                  >
                    <Plus data-icon="inline-start" aria-hidden="true" />
                    Thêm
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAddBulk} className="flex flex-col gap-2">
                <Label htmlFor="bulk-vocab-input" className="text-xs">
                  Mỗi dòng 1 từ: <code>word | nghĩa tiếng Việt | câu ví dụ</code>
                </Label>
                <Textarea
                  id="bulk-vocab-input"
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={
                    "collaborate | hợp tác | Students collaborate on group projects.\nhesitate | do dự | Don't hesitate to ask."
                  }
                />
                <div>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="min-h-10 cursor-pointer text-xs"
                  >
                    Lưu danh sách từ vào thẻ FSRS
                  </Button>
                </div>
              </form>
            )}
          </div>
        </CardContent>
      </Card>

      {!compact ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Kho thẻ từ vựng ({cards.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Từ vựng</TableHead>
                    <TableHead>Nghĩa &amp; Ví dụ</TableHead>
                    <TableHead>Lịch ôn FSRS</TableHead>
                    <TableHead className="w-20">Xóa</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cards.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="py-6 text-center text-muted-foreground"
                      >
                        Chưa có thẻ từ nào.
                      </TableCell>
                    </TableRow>
                  ) : (
                    cards.map((card) => {
                      const due = isVocabCardDue(card);
                      return (
                        <TableRow key={card.id}>
                          <TableCell className="font-semibold" translate="no">
                            <div className="flex items-center gap-1.5">
                              <span>{card.word}</span>
                              {card.cefr_level ? (
                                <Badge variant="outline" className="text-[10px]">
                                  {card.cefr_level}
                                </Badge>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-normal text-xs">
                            <div className="font-medium">{card.meaning_vi}</div>
                            {card.example_sentence ? (
                              <div
                                className="italic text-muted-foreground"
                                translate="no"
                              >
                                {card.example_sentence}
                              </div>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">
                            <Badge variant={due ? "destructive" : "secondary"}>
                              {due
                                ? "Đến hạn ôn"
                                : formatIsoDateVN(card.fsrs_due.slice(0, 10))}
                            </Badge>
                            <div className="mt-1 text-muted-foreground">
                              {card.fsrs_reps} lần · Quên: {card.fsrs_lapses}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isPending}
                              onClick={() => handleDelete(card.id)}
                              aria-label={`Xóa thẻ ${card.word}`}
                              className="size-9 cursor-pointer text-destructive"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
