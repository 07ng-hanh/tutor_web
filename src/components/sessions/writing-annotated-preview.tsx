import { ArrowRight, CheckCircle2 } from "lucide-react";
import {
  buildAnnotatedEssayLayout,
  cleanMultilinePdfText,
  cleanWritingPdfText,
  resolveWritingAnnotations,
  WRITING_CATEGORY_META,
  WRITING_CATEGORY_ORDER,
  WRITING_SCOPE_LABELS,
  type NumberedWritingAnnotation,
} from "@/lib/reports/writing-annotations";
import type { B1WriteGrading } from "@/lib/schemas/submission-analysis";

function AnnotationPreviewCard({ item }: { item: NumberedWritingAnnotation }) {
  const palette = WRITING_CATEGORY_META[item.category];
  const showScope = item.scope === "sentence" || item.scope === "paragraph";

  return (
    <div
      className="rounded-md border px-2.5 py-2 text-xs"
      style={{
        backgroundColor: palette.cardBg,
        borderColor: palette.border,
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
          style={{ backgroundColor: palette.ink }}
        >
          {item.displayNumber}
        </span>
        <span
          className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
          style={{
            backgroundColor: palette.highlightBg,
            borderColor: palette.border,
            color: palette.ink,
          }}
        >
          {palette.labelVi}
        </span>
        <span className="font-semibold text-slate-900">
          {item.short_label_vi}
        </span>
        {showScope ? (
          <span className="text-[10px] font-medium text-slate-600">
            · {WRITING_SCOPE_LABELS[item.scope]}
          </span>
        ) : null}
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          className="font-semibold text-red-700 line-through"
          translate="no"
        >
          &ldquo;{item.quote}&rdquo;
        </span>
        <ArrowRight
          aria-hidden="true"
          className="h-3 w-3 shrink-0 text-teal-700"
        />
        <span className="font-semibold text-teal-800" translate="no">
          {item.correction_en}
        </span>
      </div>

      <p className="mt-1 leading-relaxed text-slate-700">
        {item.explanation_vi}
      </p>
    </div>
  );
}

export function WritingAnnotatedPreview({
  grading,
  studentText,
  taskPrompt,
}: {
  grading: B1WriteGrading;
  studentText?: string;
  taskPrompt?: string;
}) {
  const cleanedPrompt = cleanMultilinePdfText(taskPrompt);
  const cleanedText = cleanMultilinePdfText(studentText);
  const annotations = resolveWritingAnnotations(grading);
  const layout = buildAnnotatedEssayLayout(cleanedText, annotations);

  if (!cleanedText && annotations.length === 0) {
    return null;
  }

  const legendCategories =
    layout.usedCategories.length > 0
      ? layout.usedCategories
      : WRITING_CATEGORY_ORDER;

  const improvements =
    grading.main_improvements_vi && grading.main_improvements_vi.length > 0
      ? grading.main_improvements_vi
      : grading.top_3_priorities_vi.map((detail, idx) => ({
          title_vi: `Ưu tiên cải thiện ${idx + 1}`,
          detail_vi: cleanWritingPdfText(detail),
          action_tip_vi: "",
        }));

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3">
      {cleanedPrompt ? (
        <div className="rounded-md border border-l-4 border-slate-200 border-l-teal-700 bg-slate-50 px-3 py-2">
          <p className="text-[11px] font-bold tracking-wide text-teal-800">
            ĐỀ BÀI
          </p>
          <p
            className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-800"
            translate="no"
          >
            {cleanedPrompt}
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
        <span className="font-semibold text-slate-600">Phân loại lỗi:</span>
        {legendCategories.map((cat) => {
          const palette = WRITING_CATEGORY_META[cat];
          return (
            <span key={cat} className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-sm border"
                style={{
                  backgroundColor: palette.highlightBg,
                  borderColor: palette.ink,
                }}
              />
              <span className="font-medium text-slate-800">
                {palette.labelVi}
              </span>
            </span>
          );
        })}
      </div>

      {cleanedText ? (
        <div className="flex flex-col gap-3">
          {layout.paragraphs.map((para) => {
            const firstNote = para.paragraphNotes[0];
            const borderColor = firstNote
              ? WRITING_CATEGORY_META[firstNote.category].ink
              : "#FDA4AF";

            return (
              <div key={para.index} className="flex flex-col gap-2">
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
                  <div
                    className="rounded-md border border-l-4 border-slate-200 bg-[#FFFDF7] px-3 py-2.5 text-sm leading-7 text-slate-900"
                    style={{ borderLeftColor: borderColor }}
                    translate="no"
                  >
                    {para.segments.map((seg, sIdx) => {
                      if (!seg.annotation) {
                        return <span key={sIdx}>{seg.text}</span>;
                      }
                      const pal =
                        WRITING_CATEGORY_META[seg.annotation.category];
                      return (
                        <span key={sIdx}>
                          <mark
                            className="rounded-sm px-0.5 font-semibold underline"
                            style={{
                              backgroundColor: pal.highlightBg,
                              color: pal.ink,
                            }}
                          >
                            {seg.text}
                          </mark>
                          <span
                            className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 align-super text-[10px] font-bold leading-none text-white"
                            style={{ backgroundColor: pal.ink }}
                          >
                            {seg.annotation.displayNumber}
                          </span>
                        </span>
                      );
                    })}

                    {para.paragraphNotes.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-200 pt-2">
                        {para.paragraphNotes.map((note) => {
                          const pal = WRITING_CATEGORY_META[note.category];
                          return (
                            <span
                              key={note.displayNumber}
                              className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: pal.highlightBg,
                                borderColor: pal.border,
                                color: pal.ink,
                              }}
                            >
                              <span
                                className="inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] text-white"
                                style={{ backgroundColor: pal.ink }}
                              >
                                {note.displayNumber}
                              </span>
                              {WRITING_SCOPE_LABELS[note.scope]}:{" "}
                              {note.short_label_vi}
                            </span>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-2">
                    {para.sideAnnotations.map((ann) => (
                      <div
                        key={ann.displayNumber}
                        className="flex items-start gap-1.5"
                      >
                        <ArrowRight
                          aria-hidden="true"
                          className="mt-2.5 hidden h-4 w-4 shrink-0 lg:block"
                          style={{
                            color: WRITING_CATEGORY_META[ann.category].ink,
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <AnnotationPreviewCard item={ann} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {para.belowAnnotations.length > 0 ? (
                  <div className="grid gap-2 pl-2 sm:grid-cols-2">
                    {para.belowAnnotations.map((ann) => (
                      <AnnotationPreviewCard key={ann.displayNumber} item={ann} />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {layout.unmatchedAnnotations.length > 0 ? (
        <div className="flex flex-col gap-2 border-t pt-2.5">
          <p className="text-xs font-semibold text-slate-700">
            Ghi chú sửa lỗi bổ sung
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {layout.unmatchedAnnotations.map((ann) => (
              <AnnotationPreviewCard key={ann.displayNumber} item={ann} />
            ))}
          </div>
        </div>
      ) : null}

      {improvements.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-md border border-teal-200 bg-teal-50/70 p-2.5">
          <p className="text-xs font-bold text-teal-800">
            ĐIỂM CẦN CẢI THIỆN CHÍNH
          </p>
          <div className="flex flex-col gap-2">
            {improvements.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded border border-teal-100 bg-white px-2.5 py-2 text-xs"
              >
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[11px] font-bold text-white">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {cleanWritingPdfText(item.title_vi)}
                  </p>
                  <p className="mt-0.5 text-slate-700">
                    {cleanWritingPdfText(item.detail_vi)}
                  </p>
                  {item.action_tip_vi ? (
                    <p className="mt-1 flex items-start gap-1 font-medium text-teal-800">
                      <CheckCircle2
                        aria-hidden="true"
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      />
                      <span>
                        Cách áp dụng: {cleanWritingPdfText(item.action_tip_vi)}
                      </span>
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
