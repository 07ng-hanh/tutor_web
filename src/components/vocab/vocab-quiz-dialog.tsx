"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, HelpCircle, PlayCircle, RotateCcw, Save } from "lucide-react";
import { saveVocabQuizNoteAction } from "@/app/actions/vocab";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { VocabCardRow } from "@/lib/types/database";
import { generateVocabQuiz } from "@/lib/vocab/fsrs-engine";

const QUIZ_SECONDS = 15 * 60;

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function VocabQuizDialog({
  studentId,
  sessionId,
  cards,
}: {
  studentId: string;
  sessionId?: string | null;
  cards: VocabCardRow[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [questions, setQuestions] = useState(() => generateVocabQuiz(cards, 12));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [recallRevealed, setRecallRevealed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(QUIZ_SECONDS);
  const [finished, setFinished] = useState(false);
  const [savedNoteMsg, setSavedNoteMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || finished) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, finished]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setQuestions(generateVocabQuiz(cards, 12));
      setCurrentIndex(0);
      setAnswers({});
      setSelectedOption(null);
      setRecallRevealed(false);
      setSecondsLeft(QUIZ_SECONDS);
      setFinished(false);
      setSavedNoteMsg(null);
      setError(null);
    }
  }

  const currentQuestion = questions[currentIndex];
  const correctCount = Object.values(answers).filter(Boolean).length;
  const weakWords = questions
    .filter((q) => answers[q.cardId] === false)
    .map((q) => q.word);

  function submitMcAnswer(option: string) {
    if (!currentQuestion || selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = option === currentQuestion.correctMeaning;
    setAnswers((prev) => ({ ...prev, [currentQuestion.cardId]: isCorrect }));
  }

  function submitRecallAnswer(isCorrect: boolean) {
    if (!currentQuestion) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.cardId]: isCorrect }));
    goNext();
  }

  function goNext() {
    setSelectedOption(null);
    setRecallRevealed(false);
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
  }

  function handleSaveQuizNote() {
    setError(null);
    startTransition(async () => {
      const res = await saveVocabQuizNoteAction({
        studentId,
        sessionId: sessionId ?? null,
        totalQuestions: questions.length,
        correctCount,
        weakWords,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được ghi chú quiz.");
        return;
      }
      setSavedNoteMsg("Đã lưu kết quả quiz 15 phút vào ghi chú buổi học.");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            disabled={cards.length === 0}
            className="min-h-10 cursor-pointer text-xs"
          />
        }
      >
        <PlayCircle data-icon="inline-start" aria-hidden="true" />
        Quiz 15 phút ({Math.min(cards.length, 12)} câu)
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span>Quiz từ vựng 15 phút (FSRS)</span>
            <Badge variant="outline" className="tabular-nums">
              {formatTimer(secondsLeft)}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Ưu tiên kiểm tra các từ đến hạn ôn và từ học sinh hay nhầm.
          </DialogDescription>
        </DialogHeader>

        {questions.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            Chưa có thẻ từ vựng nào để tạo quiz.
          </p>
        ) : finished ? (
          <div className="flex flex-col gap-4 py-2">
            <div className="rounded-xl border bg-accent/40 p-4 text-center">
              <CheckCircle2
                className="mx-auto mb-2 size-8 text-primary"
                aria-hidden="true"
              />
              <p className="text-lg font-semibold tabular-nums">
                Kết quả: {correctCount}/{questions.length} câu (
                {Math.round((correctCount / questions.length) * 100)}%)
              </p>
              {weakWords.length > 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Từ cần ôn thêm: <strong>{weakWords.join(", ")}</strong>
                </p>
              ) : (
                <p className="mt-1 text-xs text-primary">
                  Xuất sắc! Đúng toàn bộ câu hỏi.
                </p>
              )}
            </div>

            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            {savedNoteMsg ? (
              <Alert>
                <AlertDescription>{savedNoteMsg}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter className="flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(true)}
                className="min-h-10 cursor-pointer"
              >
                <RotateCcw data-icon="inline-start" aria-hidden="true" />
                Làm lại lượt khác
              </Button>
              {sessionId ? (
                <Button
                  type="button"
                  disabled={isPending || Boolean(savedNoteMsg)}
                  onClick={handleSaveQuizNote}
                  className="min-h-10 cursor-pointer"
                >
                  <Save data-icon="inline-start" aria-hidden="true" />
                  Lưu điểm vào buổi học
                </Button>
              ) : null}
            </DialogFooter>
          </div>
        ) : currentQuestion ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Câu {currentIndex + 1} / {questions.length}
              </span>
              {currentQuestion.cefrLevel ? (
                <Badge variant="outline" translate="no">
                  {currentQuestion.cefrLevel}
                </Badge>
              ) : null}
            </div>

            <div className="rounded-xl border bg-card p-4">
              <p className="text-xl font-bold text-foreground" translate="no">
                {currentQuestion.word}
              </p>
              {currentQuestion.exampleSentence ? (
                <p
                  className="mt-1 text-xs italic text-muted-foreground"
                  translate="no"
                >
                  &ldquo;{currentQuestion.exampleSentence}&rdquo;
                </p>
              ) : null}
            </div>

            {currentQuestion.mode === "mc" ? (
              <div className="flex flex-col gap-2">
                {currentQuestion.options.map((opt) => {
                  const isPicked = selectedOption === opt;
                  const isCorrect = opt === currentQuestion.correctMeaning;
                  const showState = selectedOption !== null;

                  let btnVariant: "outline" | "default" | "destructive" = "outline";
                  if (showState && isCorrect) btnVariant = "default";
                  else if (showState && isPicked && !isCorrect)
                    btnVariant = "destructive";

                  return (
                    <Button
                      key={opt}
                      type="button"
                      variant={btnVariant}
                      onClick={() => submitMcAnswer(opt)}
                      className="min-h-11 justify-start whitespace-normal px-3 py-2 text-left text-sm cursor-pointer"
                    >
                      {opt}
                    </Button>
                  );
                })}
                {selectedOption !== null ? (
                  <Button
                    type="button"
                    onClick={goNext}
                    className="mt-2 min-h-10 cursor-pointer"
                  >
                    {currentIndex + 1 >= questions.length
                      ? "Xem kết quả"
                      : "Câu tiếp theo"}
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {!recallRevealed ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setRecallRevealed(true)}
                    className="min-h-11 cursor-pointer"
                  >
                    <HelpCircle data-icon="inline-start" aria-hidden="true" />
                    Hiện nghĩa tiếng Việt
                  </Button>
                ) : (
                  <>
                    <div className="rounded-lg border bg-accent/40 p-3 text-sm font-medium">
                      {currentQuestion.correctMeaning}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => submitRecallAnswer(false)}
                        className="min-h-11 cursor-pointer"
                      >
                        Chưa nhớ
                      </Button>
                      <Button
                        type="button"
                        onClick={() => submitRecallAnswer(true)}
                        className="min-h-11 cursor-pointer"
                      >
                        Nhớ đúng
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
