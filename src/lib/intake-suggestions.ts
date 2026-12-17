import {
  getCefrRank,
  type B1PrelimMetrics,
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
  b1Metrics: B1PrelimMetrics | null | undefined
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
          "Giữ giai đoạn 1–2 dài hơn, ôn từ vựng kỹ ở đầu buổi và chia nhỏ từng part Reading/Listening B1 Preliminary thay vì giải full đề ngay.",
        priority: "high",
      });
    } else if (avgRank < b1PlusRank) {
      // 2. Mức B1
      suggestions.push({
        id: "stable-b1",
        condition: `Trình độ đầu vào quanh mức B1 (L:${esl.levels.listening}, S:${esl.levels.speaking}, R:${esl.levels.reading}, W:${esl.levels.writing})`,
        recommendation:
          "B1: giữ lộ trình hiện tại (ôn từ vựng buổi trước + Reading/Listening/Speaking B1 trên lớp + Writing về nhà).",
        priority: "medium",
      });
    } else {
      // 3. Từ B1+ trở lên
      suggestions.push({
        id: "b1-plus",
        condition: `Nền tảng đạt từ B1+ trở lên (R:${esl.levels.reading}, W:${esl.levels.writing})`,
        recommendation:
          "Bỏ bớt phần cơ bản, tập trung full test B1 Reading/Listening/Speaking đúng bấm giờ và siết chặt lỗi ngữ pháp ở Writing về nhà.",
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
          "Tăng luyện nói Speaking B1 trên lớp từ 25 → 30 phút (ưu tiên Part 2 miêu tả ảnh & Part 3–4 tương tác), rút gọn phần đã vững.",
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
          "Tăng ôn từ vựng đầu buổi 15 → 20 phút qua FSRS, ưu tiên từ đọc hiểu B1 Reading Part 5.",
        priority: "high",
      });
    }
  }

  // Bổ sung gợi ý tốc độ làm bài B1 Preliminary nếu chậm
  if (b1Metrics && b1Metrics.questionTypes.pacingNote === "slow") {
    suggestions.push({
      id: "b1-slow-pacing",
      condition: "Tốc độ làm bài B1 Preliminary hiện ở mức chậm (slow pacing)",
      recommendation:
        "Chia nhỏ bài Reading/Listening theo đồng hồ bấm giờ từng part ngắn trước khi ghép làm full test.",
      priority: "medium",
    });
  }

  return suggestions;
}
