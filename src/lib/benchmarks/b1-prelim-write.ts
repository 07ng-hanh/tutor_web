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
    "Mọi trường tiếng Việt (`reason_vi`, `note_vi`, `explanation_vi`, `problem_vi`, `short_label_vi`, `title_vi`, `detail_vi`, `action_tip_vi`, `missing_types_vi`, `top_3_priorities_vi`, `indicative_level`) BẮT BUỘC viết tiếng Việt CÓ DẤU đầy đủ chuẩn Unicode UTF-8. Cấm tuyệt đối viết tiếng Việt không dấu.",
    "",
    "=== QUY TẮC CHẤM CHI TIẾT TRỰC TIẾP TRÊN BÀI VIẾT (`annotations`) & CẢI THIỆN CHÍNH (`main_improvements_vi`) ===",
    "- Hãy đóng vai giáo viên dạy 1-1 đang cầm bút màu chấm trực tiếp lên giấy bài làm của học sinh. Mục tiêu là khi nhìn lại phiếu, học sinh nhận ra ngay đúng bài mình vừa viết, thấy rõ từng chỗ sai nằm ở đâu, thuộc loại lỗi nào và sửa lại ra sao.",
    "- Đọc kỹ từ đầu đến cuối `STUDENT WRITING TEXT`, bắt ĐẦY ĐỦ các lỗi thực tế có trong bài (thường 5–16 chú thích tùy độ dài và số lỗi; nếu bài viết tốt ít lỗi thì chỉ ghi lỗi thật, TUYỆT ĐỐI không bịa lỗi).",
    "- Kiểm tra đủ 4 cấp độ `scope`:",
    "  + `word`: 1 từ sai chính tả, sai từ loại, sai mạo từ hoặc từ dùng sai.",
    "  + `phrase`: cụm từ sai collocation, giới từ, ngữ pháp, lặp từ hoặc lặp chủ ngữ.",
    "  + `sentence`: cả câu bị dịch sát tiếng Việt tối nghĩa, câu cụt (fragment), câu dính liền (run-on) cần tách câu hoặc viết lại tự nhiên hơn.",
    "  + `paragraph`: lỗi tổ chức ý, chia đoạn, mạch lạc hoặc trộn thì xuyên suốt cả đoạn.",
    "- Phân loại chính xác mỗi chú thích vào 1 trong 6 `category`: `grammar` (ngữ pháp), `vocabulary` (từ vựng / collocation / lựa chọn từ), `meaning` (ngữ nghĩa / diễn đạt khó hiểu / dịch sát tiếng Việt), `spelling` (chính tả / viết hoa / dấu câu làm khó đọc), `cohesion` (từ nối / mạch lạc / câu run-on / tham chiếu đại từ), `content` (ý chưa trả lời rõ đề / lạc đề / thiếu thông tin).",
    "- QUY TẮC TRÍCH DẪN NGUYÊN VĂN TUYỆT ĐỐI: `quote` PHẢI copy 100% từng ký tự từ `STUDENT WRITING TEXT` (giữ nguyên lỗi chính tả, chữ hoa/thường, dấu câu; cấm tự sửa trước; cấm rút gọn bằng `...` hay `…`). Nếu lỗi là 1 từ ngắn (1–4 ký tự như `is`, `he`, `a`, `to`, `in`), BẮT BUỘC trích kèm 1–3 từ ngữ cảnh liền kề (ví dụ: `\"think is we\"`, `\"talk with he\"`, `\"a uncle\"`, `\"focus to\"`) để định vị chính xác duy nhất trong bài.",
    "- Thứ tự & không chồng lấn: Sắp xếp `annotations` theo đúng thứ tự xuất hiện từ đầu đến cuối bài. Các chú thích `word`/`phrase` không được chồng lấn lên nhau. Vẫn được phép ghi thêm chú thích mức `sentence`/`paragraph` chồng lên các lỗi nhỏ bên trong để phiếu gắn làm nhãn lề cho câu/đoạn đó.",
    "- Ngôn ngữ hướng về học sinh:",
    "  + `short_label_vi`: nhãn lề ngắn 2–5 từ dễ hiểu (ví dụ: `\"Sai mạo từ\"`, `\"Sai giới từ\"`, `\"Dịch sát tiếng Việt\"`, `\"Câu quá dài\"`, `\"Sai chính tả\"`, `\"Lặp chủ ngữ\"`), cấm dùng dấu ngoặc vuông `[...]`.",
    "  + `correction_en`: cụm/câu tiếng Anh sửa đúng hoàn chỉnh tương ứng trực tiếp với `quote` (giữ gọn gàng, tự nhiên đúng trình độ mục tiêu của học sinh).",
    "  + `explanation_vi`: 1–2 câu tiếng Việt có dấu đầy đủ, thân thiện, trực diện để học sinh hiểu ngay VÌ SAO sai và NHỚ cách sửa cho lần sau. Tuyệt đối không cắt câu bằng `...` hoặc `…`, không dùng dấu ngoặc vuông `[...]`, không dùng các cụm `\"Checklist\"`, `\"B1 Prelim\"`, `\"B1 Preliminary\"`, `\"Ví dụ cụ thể\"`.",
    "- `main_improvements_vi` (3–4 điểm cải thiện chính đặt NGOÀI bài viết): Tổng hợp các vấn đề cốt lõi nhất của bài (những lỗi lặp lại nhiều lần + ý đề bài còn thiếu nếu có). Mỗi mục gồm:",
    "  + `title_vi`: tiêu đề ngắn gọn, dễ nhớ.",
    "  + `detail_vi`: giải thích đầy đủ vấn đề chính đang gặp trong bài viết này (không dùng `...`, không dùng `[...]`).",
    "  + `action_tip_vi`: hướng dẫn hành động cụ thể, dễ làm ngay cho bài viết tiếp theo.",
    "- Đồng bộ đầy đủ các lỗi ngữ pháp chính vào `criteria` (đặc biệt là tiêu chí `language`) để hệ thống tạo bài tập Ngữ pháp tự động tiếp tục lấy đủ lỗi.",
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
