import lisRubric from "../../../benchmark/parameter/B1 Prelim/Lis.json";
import readRubric from "../../../benchmark/parameter/B1 Prelim/Read.json";
import speakRubric from "../../../benchmark/parameter/B1 Prelim/Speak.json";
import writeRubric from "../../../benchmark/parameter/B1 Prelim/Write.json";

export const B1_PRELIM_RUBRICS = {
  read: readRubric,
  lis: lisRubric,
  speak: speakRubric,
  write: writeRubric,
} as const;

export function buildB1SessionRubricsSummary(): string {
  const readSummary = [
    `1) READING (${readRubric.exam_format.paper}):`,
    `- Các phần: ${readRubric.exam_format.parts
      .map((p) => `Part ${p.part} (${p.task_type}, ${p.questions} câu): ${p.focus_vi}`)
      .join(" | ")}`,
    `- Tiêu chí chẩn đoán (0–5): ${readRubric.criteria
      .map((c) => `${c.name_en} (${c.name_vi})`)
      .join("; ")}`,
    `- Mức quy đổi /32: ${readRubric.scoring.indicative_level_from_raw_score_32
      .map((r) => `${r.raw_score} = ${r.indicative}`)
      .join("; ")}`,
  ].join("\n");

  const lisSummary = [
    `2) LISTENING (${lisRubric.exam_format.paper}):`,
    `- Các phần: ${lisRubric.exam_format.parts
      .map((p) => `Part ${p.part} (${p.task_type}, ${p.questions} câu): ${p.focus_vi}`)
      .join(" | ")}`,
    `- Tiêu chí chẩn đoán (0–5): ${lisRubric.criteria
      .map((c) => `${c.name_en} (${c.name_vi})`)
      .join("; ")}`,
    `- Mức quy đổi /25: ${lisRubric.scoring.indicative_level_from_raw_score_25
      .map((r) => `${r.raw_score} = ${r.indicative}`)
      .join("; ")}`,
  ].join("\n");

  const speakSummary = [
    `3) SPEAKING (${speakRubric.exam_format.paper} · tổng ${speakRubric.scoring.speaking_paper_total} điểm = 4 tiêu chí x 5 + Global Achievement x 2):`,
    `- Các phần: ${speakRubric.exam_format.parts
      .map((p) => `Part ${p.part} (${p.task_type}, ${p.duration_minutes}p): ${p.description_vi}`)
      .join(" | ")}`,
    `- 5 tiêu chí (thang 0–5): ${speakRubric.criteria
      .map((c) => `${c.name_en} (${c.name_vi}: ${c.what_it_measures_vi})`)
      .join("; ")}`,
    `- Quy tắc: CHỈ đánh giá từ ghi chú quan sát & câu trích nguyên văn; thiếu bằng chứng thì ghi chưa đủ dữ liệu, tuyệt đối không bịa.`,
  ].join("\n");

  const writeSummary = [
    `4) WRITING VỀ NHÀ (${writeRubric.exam_format.parts
      .map((p) => `Part ${p.part} (${p.task_type}, ~${p.target_words} từ)`)
      .join(" · ")}, tổng ${writeRubric.scoring.per_part_total}/part):`,
    `- 4 tiêu chí (thang 0–5): ${writeRubric.criteria
      .map((c) => `${c.name_en} (${c.name_vi})`)
      .join("; ")}`,
  ].join("\n");

  return [
    "=== CHUẨN ĐÁNH GIÁ CAMBRIDGE B1 PRELIMINARY (benchmark/parameter/B1 Prelim/*.json) ===",
    readSummary,
    lisSummary,
    speakSummary,
    writeSummary,
  ].join("\n\n");
}
