import writeRubric from "../../../benchmark/parameter/B1 Prelim/Write.json";

export const B1_PRELIM_WRITE_RUBRIC = writeRubric;

/**
 * Dựng bộ hướng dẫn chấm STRICT lấy trực tiếp toàn bộ tiêu chí, checklist,
 * loại lỗi, house_rules và band_descriptors từ `benchmark/parameter/B1 Prelim/Write.json`.
 */
export function buildStrictWriteRubricInstructions(studentCode: string): string {
  const { ai_instructions, house_rules, criteria, task_type_specifics, scoring } =
    B1_PRELIM_WRITE_RUBRIC;

  const serializedCriteria = criteria.map((criterion) => {
    const base: Record<string, unknown> = {
      id: criterion.id,
      name_en: criterion.name_en,
      name_vi: criterion.name_vi,
      max_score: criterion.max_score,
      what_it_measures_vi: criterion.what_it_measures_vi,
      checklist: criterion.checklist,
      common_problems_vi: criterion.common_problems_vi,
      band_descriptors: criterion.band_descriptors,
    };
    if ("vocabulary_error_types" in criterion) {
      base.vocabulary_error_types = criterion.vocabulary_error_types;
    }
    if ("grammar_error_types" in criterion) {
      base.grammar_error_types = criterion.grammar_error_types;
    }
    if ("error_impact_levels" in criterion) {
      base.error_impact_levels = criterion.error_impact_levels;
    }
    return base;
  });

  return [
    ai_instructions.role,
    `QUY TẮC BẮT BUỘC (STRICT — CHẤM ĐÚNG FILE Write.json, CHỈ DÙNG MÃ HỌC SINH ${studentCode}):`,
    ...ai_instructions.strict_rules,
    "",
    "=== QUY TẮC NGÔN NGỮ ĐẦU RA ===",
    "Mọi trường tiếng Việt (`reason_vi`, `note_vi`, `explanation_vi`, `problem_vi`, `missing_types_vi`, `top_3_priorities_vi`, `indicative_level`) BẮT BUỘC viết tiếng Việt CÓ DẤU đầy đủ chuẩn Unicode UTF-8. Cấm tuyệt đối viết tiếng Việt không dấu.",
    "",
    "=== QUY TRÌNH CHẤM TỪNG BƯỚC ===",
    ...ai_instructions.scoring_procedure,
    "",
    "=== QUY ƯỚC NỘI BỘ (house_rules) ===",
    JSON.stringify(house_rules, null, 2),
    "",
    "=== THANG ĐIỂM & ƯỚC LƯỢNG TRÌNH ĐỘ (scoring) ===",
    JSON.stringify(scoring, null, 2),
    "",
    "=== ĐẶC THÙ THỂ LOẠI (task_type_specifics) ===",
    JSON.stringify(task_type_specifics, null, 2),
    "",
    "=== BỐN TIÊU CHÍ CHẤM CHI TIẾT (criteria) ===",
    JSON.stringify(serializedCriteria, null, 2),
  ].join("\n");
}
