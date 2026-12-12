import {
  getCefrRank,
  type AeasMetrics,
  type EslMetrics,
} from "@/lib/schemas/assessment";

export interface AdjustmentSuggestion {
  id: string;
  condition: string;
  recommendation: string;
  priority: "high" | "medium";
}

export function buildIntakeSuggestions(
  esl: EslMetrics | null | undefined,
  aeas: AeasMetrics | null | undefined
): AdjustmentSuggestion[] {
  const suggestions: AdjustmentSuggestion[] = [];

  if (esl) {
    const ranks = [
      getCefrRank(esl.levels.listening),
      getCefrRank(esl.levels.speaking),
      getCefrRank(esl.levels.reading),
      getCefrRank(esl.levels.writing),
    ];
    const avgRank = ranks.reduce((sum, r) => sum + r, 0) / ranks.length;
    const a2PlusRank = getCefrRank("A2+");
    const b1PlusRank = getCefrRank("B1+");

    // 1. Chủ yếu A2
    if (avgRank <= a2PlusRank) {
      suggestions.push({
        id: "mostly-a2",
        condition: `Trình độ đầu vào chủ yếu quanh mức A2 (L:${esl.levels.listening}, S:${esl.levels.speaking}, R:${esl.levels.reading}, W:${esl.levels.writing})`,
        recommendation:
          "Giữ giai đoạn 1–2 dài hơn, bài mới chỉ 1 điểm ngữ pháp/buổi, cắt mệnh đề quan hệ (relative clauses); đồng thời giảm AEAS ở giai đoạn 1–2 xuống 20 phút, dồn sang bài mới và nói.",
        priority: "high",
      });
    } else if (avgRank < b1PlusRank) {
      // 2. Mức B1
      suggestions.push({
        id: "stable-b1",
        condition: `Trình độ đầu vào quanh mức B1 (L:${esl.levels.listening}, S:${esl.levels.speaking}, R:${esl.levels.reading}, W:${esl.levels.writing})`,
        recommendation: "B1: giữ lộ trình hiện tại (4 buổi/tuần theo đúng 5 giai đoạn).",
        priority: "medium",
      });
    } else {
      // 3. Từ B1+ trở lên
      suggestions.push({
        id: "b1-plus",
        condition: `Nền tảng đạt từ B1+ trở lên (R:${esl.levels.reading}, W:${esl.levels.writing})`,
        recommendation:
          "Bỏ bớt phần cơ bản ở giai đoạn 1–2, tăng đọc, viết và các dạng AEAS khó.",
        priority: "medium",
      });
    }

    // 4. Nói yếu hơn Reading/Writing
    const speakingRank = getCefrRank(esl.levels.speaking);
    const readingRank = getCefrRank(esl.levels.reading);
    const writingRank = getCefrRank(esl.levels.writing);
    if (speakingRank < readingRank || speakingRank < writingRank) {
      suggestions.push({
        id: "weak-speaking",
        condition: `Speaking (${esl.levels.speaking}) yếu hơn Reading (${esl.levels.reading}) / Writing (${esl.levels.writing})`,
        recommendation:
          "Tăng luyện nói 20 → 30 phút/buổi, bớt thời lượng AEAS (ở GĐ 1–2 giảm AEAS còn 20 phút để dồn sang nói và bài mới).",
        priority: "high",
      });
    }

    // 5. Phát âm nhiều lỗi
    const pronunciationIssueCount =
      esl.pronunciation.difficultSounds.length +
      (esl.pronunciation.finalSounds.trim().length > 0 ? 1 : 0) +
      (esl.pronunciation.wordStress.trim().length > 0 ? 1 : 0);

    if (pronunciationIssueCount >= 2) {
      suggestions.push({
        id: "pronunciation-drills",
        condition: `Phát hiện nhiều điểm cần chỉnh ở Pronunciation (${pronunciationIssueCount} nhóm lỗi)`,
        recommendation:
          "Thêm 5 phút phát âm mỗi buổi (luyện âm cuối final sounds, trọng âm word stress và âm khó).",
        priority: "medium",
      });
    }

    // 6. Từ vựng yếu
    const hasWeakVocab =
      (esl.vocabulary.quizScore !== null && esl.vocabulary.quizScore < 65) ||
      esl.vocabulary.weakGroups.length >= 2;

    if (hasWeakVocab) {
      const scoreText =
        esl.vocabulary.quizScore !== null
          ? `điểm quiz ${esl.vocabulary.quizScore}/100`
          : `${esl.vocabulary.weakGroups.length} nhóm từ yếu`;
      suggestions.push({
        id: "weak-vocab",
        condition: `Vocabulary yếu (${scoreText})`,
        recommendation:
          "Ôn từ 15 → 20 phút mỗi buổi, ưu tiên từ trong sách trường và thẻ FSRS.",
        priority: "high",
      });
    }
  }

  // Bổ sung gợi ý tốc độ AEAS nếu chậm
  if (aeas && aeas.questionTypes.pacingNote === "slow") {
    suggestions.push({
      id: "aeas-slow-pacing",
      condition: "Tốc độ làm bài AEAS hiện ở mức chậm (slow pacing)",
      recommendation:
        "Chia nhỏ bài luyện AEAS theo đồng hồ bấm giờ từng section ngắn trước khi làm full test.",
      priority: "medium",
    });
  }

  return suggestions;
}
