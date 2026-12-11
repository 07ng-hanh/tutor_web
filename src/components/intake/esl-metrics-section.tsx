"use client";

import type { CefrLevel, EslMetrics } from "@/lib/schemas/assessment";
import { CEFR_OPTIONS } from "@/lib/schemas/template";
import { CsvTextInput } from "@/components/intake/csv-text-input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const LEARNING_PREFERENCES = [
  { id: "speaking", label: "Speaking (Thích nói)" },
  { id: "reading", label: "Reading (Thích đọc)" },
  { id: "games", label: "Games (Trò chơi)" },
  { id: "writing", label: "Writing (Viết)" },
  { id: "listening", label: "Listening (Nghe)" },
] as const;

export function EslMetricsSection({
  value,
  onChange,
}: {
  value: EslMetrics;
  onChange: (next: EslMetrics) => void;
}) {
  function togglePreference(prefId: string) {
    const exists = value.learningStyle.preferredActivities.includes(prefId);
    const nextPrefs = exists
      ? value.learningStyle.preferredActivities.filter((item) => item !== prefId)
      : [...value.learningStyle.preferredActivities, prefId];

    onChange({
      ...value,
      learningStyle: {
        ...value.learningStyle,
        preferredActivities: nextPrefs,
      },
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Tham số môn <span translate="no">ESL</span> (8 nhóm chỉ số)
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {/* 1. Level 4 kỹ năng */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-foreground">
            1. <span translate="no">Level</span> (A1–B2, có +/-)
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["listening", "Listening"],
                ["speaking", "Speaking"],
                ["reading", "Reading"],
                ["writing", "Writing"],
              ] as const
            ).map(([skillKey, skillLabel]) => (
              <div key={skillKey} className="flex flex-col gap-1.5">
                <Label htmlFor={`esl-level-${skillKey}`} translate="no">
                  {skillLabel}
                </Label>
                <select
                  id={`esl-level-${skillKey}`}
                  value={value.levels[skillKey]}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      levels: {
                        ...value.levels,
                        [skillKey]: e.target.value as CefrLevel,
                      },
                    })
                  }
                  className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {CEFR_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Vocabulary */}
        <section className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="esl-vocab-score">
              2. <span translate="no">Vocabulary</span> — Điểm quiz (0–100)
            </Label>
            <Input
              id="esl-vocab-score"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={value.vocabulary.quizScore ?? ""}
              onChange={(e) => {
                const raw = e.target.value.trim();
                onChange({
                  ...value,
                  vocabulary: {
                    ...value.vocabulary,
                    quizScore: raw === "" ? null : Number(raw),
                  },
                });
              }}
              placeholder="Ví dụ: 62…"
              className="h-11"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="esl-vocab-weak">
              Nhóm từ yếu (cách nhau bởi dấu phẩy)
            </Label>
            <CsvTextInput
              id="esl-vocab-weak"
              value={value.vocabulary.weakGroups}
              onChange={(weakGroups) =>
                onChange({
                  ...value,
                  vocabulary: {
                    ...value.vocabulary,
                    weakGroups,
                  },
                })
              }
              placeholder="academic verbs, collocations, science…"
            />
          </div>
        </section>

        {/* 3. Grammar */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-foreground">
            3. <span translate="no">Grammar</span> (cách nhau bởi dấu phẩy)
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="esl-gram-correct">Thì / cấu trúc đúng</Label>
              <CsvTextInput
                id="esl-gram-correct"
                value={value.grammar.correctStructures}
                onChange={(correctStructures) =>
                  onChange({
                    ...value,
                    grammar: {
                      ...value.grammar,
                      correctStructures,
                    },
                  })
                }
                placeholder="Present Simple, Past Simple…"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="esl-gram-wrong">Cấu trúc sai</Label>
              <CsvTextInput
                id="esl-gram-wrong"
                value={value.grammar.wrongStructures}
                onChange={(wrongStructures) =>
                  onChange({
                    ...value,
                    grammar: {
                      ...value.grammar,
                      wrongStructures,
                    },
                  })
                }
                placeholder="Present Perfect, Relative clauses…"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="esl-gram-repeat">Lỗi lặp lại</Label>
              <CsvTextInput
                id="esl-gram-repeat"
                value={value.grammar.repeatedErrors}
                onChange={(repeatedErrors) =>
                  onChange({
                    ...value,
                    grammar: {
                      ...value.grammar,
                      repeatedErrors,
                    },
                  })
                }
                placeholder="chia động từ ngôi 3, mạo từ a/an/the…"
              />
            </div>
          </div>
        </section>

        {/* 4. Pronunciation */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-foreground">
            4. <span translate="no">Pronunciation</span>
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="esl-pron-final">Âm cuối (final sounds)</Label>
              <Input
                id="esl-pron-final"
                value={value.pronunciation.finalSounds}
                onChange={(e) =>
                  onChange({
                    ...value,
                    pronunciation: {
                      ...value.pronunciation,
                      finalSounds: e.target.value,
                    },
                  })
                }
                placeholder="hay rơi /s/, /z/, /ed/…"
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="esl-pron-stress">Trọng âm (word stress)</Label>
              <Input
                id="esl-pron-stress"
                value={value.pronunciation.wordStress}
                onChange={(e) =>
                  onChange({
                    ...value,
                    pronunciation: {
                      ...value.pronunciation,
                      wordStress: e.target.value,
                    },
                  })
                }
                placeholder="từ 3 âm tiết nhấn sai âm tiết 2…"
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="esl-pron-hard">
                Âm khó (cách nhau dấu phẩy)
              </Label>
              <CsvTextInput
                id="esl-pron-hard"
                value={value.pronunciation.difficultSounds}
                onChange={(difficultSounds) =>
                  onChange({
                    ...value,
                    pronunciation: {
                      ...value.pronunciation,
                      difficultSounds,
                    },
                  })
                }
                placeholder="/θ/, /ð/, /ʃ/…"
              />
            </div>
          </div>
        </section>

        {/* 5. Fluency + 6. Confidence */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-foreground">
              5. <span translate="no">Fluency</span> (giáo viên nhập)
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="esl-fluency-words" className="text-xs">
                  Từ / câu trả lời
                </Label>
                <Input
                  id="esl-fluency-words"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={value.fluency.wordsPerResponse ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onChange({
                      ...value,
                      fluency: {
                        ...value.fluency,
                        wordsPerResponse: raw === "" ? null : Number(raw),
                      },
                    });
                  }}
                  placeholder="12…"
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="esl-fluency-hesitate" className="text-xs">
                  Ngập ngừng
                </Label>
                <Input
                  id="esl-fluency-hesitate"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={value.fluency.hesitationCount ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onChange({
                      ...value,
                      fluency: {
                        ...value.fluency,
                        hesitationCount: raw === "" ? null : Number(raw),
                      },
                    });
                  }}
                  placeholder="4…"
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="esl-fluency-self" className="text-xs">
                  Tự sửa
                </Label>
                <Input
                  id="esl-fluency-self"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={value.fluency.selfCorrectionCount ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onChange({
                      ...value,
                      fluency: {
                        ...value.fluency,
                        selfCorrectionCount: raw === "" ? null : Number(raw),
                      },
                    });
                  }}
                  placeholder="1…"
                  className="h-11"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-foreground">
              6. <span translate="no">Confidence</span> (1–5)
            </h3>
            <div className="grid grid-cols-5 gap-2" role="group" aria-label="Mức tự tin">
              {[1, 2, 3, 4, 5].map((score) => {
                const active = value.confidence === score;
                return (
                  <button
                    key={score}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...value, confidence: score })}
                    className={`min-h-11 cursor-pointer rounded-lg border text-sm font-semibold tabular-nums transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    {score}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. School textbook */}
        <section className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="esl-textbook-lesson">
              7. <span translate="no">School textbook</span> — Bài đang thấy khó
            </Label>
            <Input
              id="esl-textbook-lesson"
              value={value.schoolTextbook.hardLesson}
              onChange={(e) =>
                onChange({
                  ...value,
                  schoolTextbook: {
                    ...value.schoolTextbook,
                    hardLesson: e.target.value,
                  },
                })
              }
              placeholder="Unit 4: Science & Technology…"
              className="h-11"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="esl-textbook-diff">Mức độ khó sách trường</Label>
            <select
              id="esl-textbook-diff"
              value={value.schoolTextbook.difficultyLevel}
              onChange={(e) =>
                onChange({
                  ...value,
                  schoolTextbook: {
                    ...value.schoolTextbook,
                    difficultyLevel: e.target.value as EslMetrics["schoolTextbook"]["difficultyLevel"],
                  },
                })
              }
              className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="easy">Dễ (theo kịp tốt)</option>
              <option value="medium">Trung bình (cần củng cố)</option>
              <option value="hard">Khó (đuối từ vựng/ngữ pháp)</option>
              <option value="very_hard">Rất khó (cần bổ trợ riêng)</option>
            </select>
          </div>
        </section>

        {/* 8. Learning style */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-foreground">
            8. <span translate="no">Learning style</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {LEARNING_PREFERENCES.map((pref) => {
              const selected = value.learningStyle.preferredActivities.includes(
                pref.id
              );
              return (
                <button
                  key={pref.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => togglePreference(pref.id)}
                  className={`min-h-10 cursor-pointer rounded-lg border px-3 text-xs font-medium transition-colors ${
                    selected
                      ? "border-primary bg-accent text-primary"
                      : "border-input bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {pref.label}
                </button>
              );
            })}
          </div>
          <div className="max-w-xs">
            <Label htmlFor="esl-attention-span">
              Thời gian tập trung liên tục (phút)
            </Label>
            <Input
              id="esl-attention-span"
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
          </div>
        </section>
      </CardContent>
    </Card>
  );
}
