export const VIETNAMESE_DIACRITICS_RULE =
  "BẮT BUỘC VỀ NGÔN NGỮ: Mọi trường giải thích/nhận xét/tóm tắt bằng tiếng Việt (`meaningVi`, `explanationVi`, `summaryVi`, `reason_vi`, `note_vi`, `explanation_vi`, `problem_vi`, `short_label_vi`, `title_vi`, `detail_vi`, `action_tip_vi`, `top_3_priorities_vi`, `missing_types_vi`, `indicative_level`, `summary`, `instructionsVi`, `teacherTipVi`) PHẢI viết tiếng Việt có dấu đầy đủ chuẩn Unicode UTF-8 (ví dụ: \"Không có đề bài\", \"Thì hiện tại hoàn thành\", \"Giải thích ngắn gọn\"). TUYỆT ĐỐI CẤM viết tiếng Việt không dấu (như \"Khong co de bai\", \"hien tai hoan thanh\"). Giữ nguyên tiếng Anh cho thuật ngữ, từ vựng, câu trích và câu ví dụ tiếng Anh.";

const VIETNAMESE_KEY_PATTERN = /(?:vi|summary|indicative_level)$/i;
const VIETNAMESE_DIACRITIC_CHAR =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const UNACCENTED_VIETNAMESE_WORDS =
  /\b(khong|ngu|phap|tu|vung|bai|viet|hoc|sinh|cau|dong|danh|gioi|thi|hien|tai|qua|khu|hoan|thanh|giai|thich|thieu|thua|sua|chinh|xac|kiem|tra|noi|dung|de|duoi|khoang|hoac|thap|hon|tranh|doan|chuyen|sang|lien|quan|dau|gach|ngang|ngat|quang|dot|ngot|cai|thien|them|mao|truoc|so|it|nhieu|dat|quy|tac|chi|duoc|nen|can|phai|dung|sai|loi)\b/gi;

function isLikelyUnaccentedVietnamese(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 15) return false;
  if (VIETNAMESE_DIACRITIC_CHAR.test(trimmed)) return false;

  const matches = trimmed.match(UNACCENTED_VIETNAMESE_WORDS);
  return (matches?.length ?? 0) >= 2;
}

function walkForUnaccentedFields(
  value: unknown,
  path: string,
  currentKey: string,
  violations: string[]
): void {
  if (typeof value === "string") {
    if (
      VIETNAMESE_KEY_PATTERN.test(currentKey) &&
      isLikelyUnaccentedVietnamese(value)
    ) {
      violations.push(path || currentKey);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      walkForUnaccentedFields(item, `${path}[${index}]`, currentKey, violations);
    });
    return;
  }

  if (value !== null && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      const nextPath = path ? `${path}.${key}` : key;
      walkForUnaccentedFields(nested, nextPath, key, violations);
    }
  }
}

/**
 * Phát hiện các trường tiếng Việt trong JSON AI trả về bị viết không dấu.
 */
export function detectUnaccentedVietnameseFields(value: unknown): string[] {
  const violations: string[] = [];
  walkForUnaccentedFields(value, "", "", violations);
  return violations;
}
