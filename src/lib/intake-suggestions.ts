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
          "Kéo dài Phase 1–2, mỗi buổi chỉ tập trung 1 điểm ngữ pháp trọng tâm và tạm bỏ qua mệnh đề quan hệ (relative clauses).",
        priority: "high",
      });
    }

    // 2. B1+ trở lên
    if (avgRank >= b1PlusRank) {
      suggestions.push({
        id: "b1-plus",
        condition: `Nền tảng đạt từ B1+ trở lên (R:${esl.levels.reading}, W:${esl.levels.writing})`,
        recommendation:
          "Giảm phần ngữ pháp cơ bản ở Phase 1–2, tăng tỷ trọng Reading/Writing học thuật và đề AEAS mức khó.",
        priority: "medium",
      });
    }

    // 3. Speaking yếu hơn Reading/Writing
    const speakingRank = getCefrRank(esl.levels.speaking);
    const readingRank = getCefrRank(esl.levels.reading);
    const writingRank = getCefrRank(esl.levels.writing);
    if (speakingRank < readingRank || speakingRank < writingRank) {
      suggestions.push({
        id: "weak-speaking",
        condition: `Speaking (${esl.levels.speaking}) yếu hơn Reading (${esl.levels.reading}) / Writing (${esl.levels.writing})`,
        recommendation:
          "Tăng thời lượng luyện nói mỗi buổi từ 20 phút lên 30 phút (ưu tiên trả lời câu hoàn chỉnh và mở rộng ý).",
        priority: "high",
      });
    }

    // 4. Phát âm nhiều lỗi
    const pronunciationIssueCount =
      esl.pronunciation.difficultSounds.length +
      (esl.pronunciation.finalSounds.trim().length > 0 ? 1 : 0) +
      (esl.pronunciation.wordStress.trim().length > 0 ? 1 : 0);

    if (pronunciationIssueCount >= 2) {
      suggestions.push({
        id: "pronunciation-drills",
        condition: `Phát hiện nhiều điểm cần chỉnh ở Pronunciation (${pronunciationIssueCount} nhóm lỗi)`,
        recommendation:
          "Thêm 5 phút đầu/cuối mỗi buổi để luyện âm cuối (final sounds), trọng âm từ (word stress) và âm khó.",
        priority: "medium",
      });
    }

    // 5. Từ vựng yếu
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
          "Tăng thời lượng ôn từ vựng mỗi buổi từ 15 phút lên 20 phút, gắn với nhóm từ mục tiêu của Phase.",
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
