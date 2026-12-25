import type {
  B1WriteGrading,
  WritingAnnotation,
  WritingAnnotationScope,
  WritingErrorCategory,
} from "@/lib/schemas/submission-analysis";

export interface CategoryPalette {
  labelVi: string;
  highlightBg: string;
  border: string;
  ink: string;
  cardBg: string;
}

export const WRITING_CATEGORY_META: Record<
  WritingErrorCategory,
  CategoryPalette
> = {
  grammar: {
    labelVi: "Ngữ pháp",
    highlightBg: "#FEE2E2",
    border: "#FCA5A5",
    ink: "#B91C1C",
    cardBg: "#FFF5F5",
  },
  vocabulary: {
    labelVi: "Từ vựng",
    highlightBg: "#FEF3C7",
    border: "#FCD34D",
    ink: "#B45309",
    cardBg: "#FFFBEB",
  },
  meaning: {
    labelVi: "Ngữ nghĩa",
    highlightBg: "#EDE9FE",
    border: "#C4B5FD",
    ink: "#6D28D9",
    cardBg: "#F5F3FF",
  },
  spelling: {
    labelVi: "Chính tả",
    highlightBg: "#FCE7F3",
    border: "#F9A8D4",
    ink: "#BE185D",
    cardBg: "#FDF2F8",
  },
  cohesion: {
    labelVi: "Liên kết",
    highlightBg: "#DBEAFE",
    border: "#93C5FD",
    ink: "#1D4ED8",
    cardBg: "#EFF6FF",
  },
  content: {
    labelVi: "Nội dung",
    highlightBg: "#CCFBF1",
    border: "#5EEAD4",
    ink: "#0F766E",
    cardBg: "#F0FDFA",
  },
};

export const WRITING_CATEGORY_ORDER: WritingErrorCategory[] = [
  "grammar",
  "vocabulary",
  "meaning",
  "spelling",
  "cohesion",
  "content",
];

export const WRITING_SCOPE_LABELS: Record<WritingAnnotationScope, string> = {
  word: "Từ",
  phrase: "Cụm từ",
  sentence: "Cả câu",
  paragraph: "Cả đoạn",
};

export interface NumberedWritingAnnotation extends WritingAnnotation {
  displayNumber: number;
  startOffset: number | null;
  endOffset: number | null;
  paragraphIndex: number | null;
}

export interface EssaySegment {
  text: string;
  annotation: NumberedWritingAnnotation | null;
}

export interface AnnotatedParagraph {
  index: number;
  originalText: string;
  segments: EssaySegment[];
  paragraphNotes: NumberedWritingAnnotation[];
  sideAnnotations: NumberedWritingAnnotation[];
  belowAnnotations: NumberedWritingAnnotation[];
  estimatedLines: number;
}

export interface AnnotatedEssayLayout {
  paragraphs: AnnotatedParagraph[];
  unmatchedAnnotations: NumberedWritingAnnotation[];
  usedCategories: WritingErrorCategory[];
  totalCount: number;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripTrailingEllipsis(text: string): string {
  return text.replace(/\s*(?:\.{3,}|…)+\s*/g, " ");
}

/**
 * Làm sạch văn bản theo quy tắc AGENTS.md Mục 4 cho PDF Writing A4:
 * xóa nhãn trong ngoặc vuông `[...]`, cụm bị cấm, mã học sinh `studentCode` nếu có,
 * chuẩn hóa khoảng trắng nhưng TUYỆT ĐỐI không cắt ngắn nội dung.
 */
export function cleanWritingPdfText(
  raw: string | null | undefined,
  studentCode?: string
): string {
  let cleaned = (raw ?? "")
    .replace(/\s*\[[^\]]*\]\s*/g, " ")
    .replace(/\bB1\s*Prelim(?:inary)?\b/gi, "")
    .replace(/\bChecklist\b/gi, "")
    .replace(/Ví dụ cụ thể/gi, "");

  if (studentCode && studentCode.trim().length >= 2) {
    const codePattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(studentCode.trim())}(?![\\p{L}\\p{N}])`,
      "giu"
    );
    cleaned = cleaned.replace(codePattern, "");
  }

  cleaned = stripTrailingEllipsis(cleaned)
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned;
}

/**
 * Giữ nguyên xuống dòng đoạn văn cho văn bản gốc (đề bài hoặc bài làm),
 * chỉ loại bỏ mã học sinh hoặc cụm bị cấm nếu lỡ xuất hiện.
 */
export function cleanMultilinePdfText(
  raw: string | null | undefined,
  studentCode?: string
): string {
  const lines = (raw ?? "").split(/\r?\n/);
  return lines
    .map((line) => cleanWritingPdfText(line, studentCode))
    .filter((line) => line.length > 0)
    .join("\n");
}

function mapLegacyIssueToCategory(
  criterionId: string,
  issueType: string
): WritingErrorCategory {
  const lower = issueType.toLowerCase();
  if (lower.includes("spelling")) return "spelling";
  if (
    lower.includes("run_on") ||
    lower.includes("fragment") ||
    lower.includes("cohes") ||
    lower.includes("link") ||
    criterionId === "organisation"
  ) {
    return "cohesion";
  }
  if (
    lower.includes("l1_transfer") ||
    lower.includes("unclear") ||
    lower.includes("meaning")
  ) {
    return "meaning";
  }
  if (criterionId === "content") return "content";
  if (criterionId === "communicative_achievement") return "meaning";
  if (
    lower.includes("word_choice") ||
    lower.includes("collocation") ||
    lower.includes("vague") ||
    lower.includes("repetition") ||
    lower.includes("register")
  ) {
    return "vocabulary";
  }
  return "grammar";
}

function mapLegacyIssueToShortLabel(
  category: WritingErrorCategory,
  issueType: string
): string {
  const lower = issueType.toLowerCase();
  if (lower.includes("article")) return "Sai mạo từ";
  if (lower.includes("preposition")) return "Sai giới từ";
  if (lower.includes("tense")) return "Sai thì động từ";
  if (lower.includes("subject_verb")) return "Hòa hợp chủ-vị";
  if (lower.includes("pronoun")) return "Sai đại từ";
  if (lower.includes("plural") || lower.includes("countable")) {
    return "Số ít / số nhiều";
  }
  if (lower.includes("missing_verb") || lower.includes("copula")) {
    return "Thiếu động từ";
  }
  if (lower.includes("word_form")) return "Sai từ loại";
  if (lower.includes("word_choice")) return "Chọn sai từ";
  if (lower.includes("collocation")) return "Kết hợp từ chưa tự nhiên";
  if (lower.includes("spelling")) return "Sai chính tả";
  if (lower.includes("run_on")) return "Câu quá dài";
  if (lower.includes("fragment")) return "Câu chưa hoàn chỉnh";
  if (lower.includes("word_order")) return "Sai trật tự từ";
  if (lower.includes("l1_transfer")) return "Dịch sát tiếng Việt";
  if (lower.includes("repetition")) return "Lặp từ";
  if (lower.includes("verb_pattern")) return "Sai dạng động từ";
  if (lower.includes("modal")) return "Sai động từ khuyết thiếu";
  if (lower.includes("register")) return "Giọng điệu chưa phù hợp";

  return `Lỗi ${WRITING_CATEGORY_META[category].labelVi.toLowerCase()}`;
}

function inferScopeFromQuote(quote: string): WritingAnnotationScope {
  const words = quote.trim().split(/\s+/).filter(Boolean).length;
  if (words <= 1) return "word";
  if (words <= 8) return "phrase";
  return "sentence";
}

function cleanAnnotationItem(
  ann: WritingAnnotation,
  studentCode?: string
): WritingAnnotation | null {
  const quote = cleanWritingPdfText(ann.quote, studentCode);
  if (!quote) return null;
  const shortLabel =
    cleanWritingPdfText(ann.short_label_vi, studentCode) ||
    `Lỗi ${WRITING_CATEGORY_META[ann.category].labelVi.toLowerCase()}`;
  const explanation =
    cleanWritingPdfText(ann.explanation_vi, studentCode) ||
    "Cần chỉnh sửa lại chỗ này cho tự nhiên và chính xác hơn.";
  const correction =
    cleanWritingPdfText(ann.correction_en, studentCode) || quote;

  return {
    quote,
    category: ann.category,
    scope: ann.scope,
    severity: ann.severity,
    short_label_vi: shortLabel,
    explanation_vi: explanation,
    correction_en: correction,
  };
}

/**
 * Trả về danh sách chú thích trực tiếp trên bài viết.
 * Nếu là bản ghi cũ chưa có `annotations`, tự động chuyển đổi từ `criteria[].weaknesses`
 * và `linking_devices.used_incorrectly`.
 */
export function resolveWritingAnnotations(
  grading: B1WriteGrading,
  studentCode?: string
): WritingAnnotation[] {
  if (grading.annotations && grading.annotations.length > 0) {
    return grading.annotations
      .map((ann) => cleanAnnotationItem(ann, studentCode))
      .filter((item): item is WritingAnnotation => item !== null);
  }

  const fallback: WritingAnnotation[] = [];
  const seen = new Set<string>();

  for (const criterion of grading.criteria) {
    for (const weakness of criterion.weaknesses) {
      const cleanedQuote = cleanWritingPdfText(weakness.quote, studentCode);
      const key = cleanedQuote.toLowerCase();
      if (!cleanedQuote || seen.has(key)) continue;
      seen.add(key);

      const category = mapLegacyIssueToCategory(
        criterion.id,
        weakness.issue_type
      );
      fallback.push({
        quote: cleanedQuote,
        category,
        scope: inferScopeFromQuote(cleanedQuote),
        severity: weakness.impact,
        short_label_vi: mapLegacyIssueToShortLabel(
          category,
          weakness.issue_type
        ),
        explanation_vi:
          cleanWritingPdfText(weakness.explanation_vi, studentCode) ||
          "Cần chỉnh lại cho rõ nghĩa và chính xác hơn.",
        correction_en:
          cleanWritingPdfText(weakness.suggested_fix_en, studentCode) ||
          cleanedQuote,
      });
    }
  }

  for (const badLink of grading.linking_devices.used_incorrectly) {
    const cleanedQuote = cleanWritingPdfText(badLink.quote, studentCode);
    const key = cleanedQuote.toLowerCase();
    if (!cleanedQuote || seen.has(key)) continue;
    seen.add(key);

    fallback.push({
      quote: cleanedQuote,
      category: "cohesion",
      scope: inferScopeFromQuote(cleanedQuote),
      severity: "noticeable_meaning_clear",
      short_label_vi: "Dùng từ nối chưa hợp",
      explanation_vi:
        cleanWritingPdfText(badLink.problem_vi, studentCode) ||
        "Nên chọn từ nối phù hợp hơn với mạch ý trong câu.",
      correction_en: "Tách câu hoặc thay bằng từ nối phù hợp hơn",
    });
  }

  return fallback;
}

interface MatchSpan {
  start: number;
  end: number;
}

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF]/.test(ch);
}

function hasCleanBoundaries(text: string, start: number, end: number): boolean {
  const first = text[start];
  const last = text[end - 1];
  const beforeOk = !isWordChar(first) || !isWordChar(text[start - 1]);
  const afterOk = !isWordChar(last) || !isWordChar(text[end]);
  return beforeOk && afterOk;
}

function buildFlexibleQuoteRegex(quote: string): RegExp {
  const tokens = quote
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token) =>
      escapeRegExp(token)
        .replace(/['’]/g, "['’]")
        .replace(/["“”]/g, '["“”]')
    );
  const body = tokens.join("\\s+");
  return new RegExp(body, "gi");
}

function findBestMatchInText(
  text: string,
  quote: string,
  occupiedRanges: MatchSpan[],
  allowOverlap: boolean
): MatchSpan | null {
  const trimmedQuote = quote.trim();
  if (!trimmedQuote) return null;

  const overlapsOccupied = (start: number, end: number): boolean => {
    if (allowOverlap) return false;
    return occupiedRanges.some((r) => start < r.end && end > r.start);
  };

  // Tầng 1: Khớp chính xác chuỗi (ưu tiên ranh giới từ và không chồng lấn)
  let searchFrom = 0;
  while (searchFrom < text.length) {
    const idx = text.indexOf(trimmedQuote, searchFrom);
    if (idx === -1) break;
    const end = idx + trimmedQuote.length;
    if (hasCleanBoundaries(text, idx, end) && !overlapsOccupied(idx, end)) {
      return { start: idx, end };
    }
    searchFrom = idx + 1;
  }

  // Tầng 2: Khớp linh hoạt hoa/thường, khoảng trắng, dấu nháy cong/thẳng (ưu tiên ranh giới từ)
  const regex = buildFlexibleQuoteRegex(trimmedQuote);
  for (const match of text.matchAll(regex)) {
    const start = match.index;
    if (start === undefined) continue;
    const end = start + match[0].length;
    if (hasCleanBoundaries(text, start, end) && !overlapsOccupied(start, end)) {
      return { start, end };
    }
  }

  // Tầng 3: Nếu là quote dài (> 4 ký tự) dính dấu câu sát cạnh, chấp nhận khớp linh hoạt không bắt buộc ranh giới chặt
  if (trimmedQuote.length > 4) {
    regex.lastIndex = 0;
    for (const match of text.matchAll(regex)) {
      const start = match.index;
      if (start === undefined) continue;
      const end = start + match[0].length;
      if (!overlapsOccupied(start, end)) {
        return { start, end };
      }
    }
  }

  return null;
}

interface PlacedCandidate {
  annotation: WritingAnnotation;
  paragraphIndex: number;
  start: number;
  end: number;
  asParagraphNote: boolean;
}

/**
 * Định vị các lỗi vào đúng đoạn văn gốc của học sinh để dựng giao diện
 * highlight + mũi tên SVG + thẻ chú thích lề phải giống bài chấm tay.
 */
export function buildAnnotatedEssayLayout(
  studentText: string,
  annotations: WritingAnnotation[]
): AnnotatedEssayLayout {
  const rawParagraphs = studentText
    .split(/\r?\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const occupiedByParagraph: MatchSpan[][] = rawParagraphs.map(() => []);
  const placed: PlacedCandidate[] = [];
  const unmatchedRaw: WritingAnnotation[] = [];

  // Ưu tiên định vị word/phrase trước để các highlight nhỏ luôn được vẽ chính xác trong dòng chữ.
  const orderedForMatching = [
    ...annotations
      .map((ann, origIdx) => ({ ann, origIdx }))
      .filter((x) => x.ann.scope === "word" || x.ann.scope === "phrase"),
    ...annotations
      .map((ann, origIdx) => ({ ann, origIdx }))
      .filter((x) => x.ann.scope === "sentence" || x.ann.scope === "paragraph"),
  ];

  for (const { ann } of orderedForMatching) {
    let matched: PlacedCandidate | null = null;

    if (ann.scope === "paragraph") {
      // Với lỗi mức đoạn, tìm đoạn chứa quote (cho phép chồng lấn với các lỗi nhỏ bên trong)
      for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx += 1) {
        const paraText = rawParagraphs[pIdx] ?? "";
        const span = findBestMatchInText(paraText, ann.quote, [], true);
        if (span) {
          matched = {
            annotation: ann,
            paragraphIndex: pIdx,
            start: span.start,
            end: span.end,
            asParagraphNote: true,
          };
          break;
        }
      }
    } else if (ann.scope === "sentence") {
      // Với lỗi mức câu, ưu tiên highlight inline nếu không đè lên lỗi nhỏ; nếu đè thì chuyển thành nhãn lề đoạn
      for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx += 1) {
        const paraText = rawParagraphs[pIdx] ?? "";
        const occupied = occupiedByParagraph[pIdx] ?? [];
        const freeSpan = findBestMatchInText(paraText, ann.quote, occupied, false);
        if (freeSpan) {
          occupied.push(freeSpan);
          matched = {
            annotation: ann,
            paragraphIndex: pIdx,
            start: freeSpan.start,
            end: freeSpan.end,
            asParagraphNote: false,
          };
          break;
        }
        const overlapSpan = findBestMatchInText(paraText, ann.quote, [], true);
        if (overlapSpan) {
          matched = {
            annotation: ann,
            paragraphIndex: pIdx,
            start: overlapSpan.start,
            end: overlapSpan.end,
            asParagraphNote: true,
          };
          break;
        }
      }
    } else {
      for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx += 1) {
        const paraText = rawParagraphs[pIdx] ?? "";
        const occupied = occupiedByParagraph[pIdx] ?? [];
        const span = findBestMatchInText(paraText, ann.quote, occupied, false);
        if (span) {
          occupied.push(span);
          matched = {
            annotation: ann,
            paragraphIndex: pIdx,
            start: span.start,
            end: span.end,
            asParagraphNote: false,
          };
          break;
        }
      }
    }

    if (matched) {
      placed.push(matched);
    } else {
      unmatchedRaw.push(ann);
    }
  }

  let nextNumber = 1;
  const usedCategorySet = new Set<WritingErrorCategory>();

  const paragraphs: AnnotatedParagraph[] = rawParagraphs.map(
    (originalText, pIdx) => {
      const inlineMatches = placed
        .filter((c) => c.paragraphIndex === pIdx && !c.asParagraphNote)
        .sort((a, b) => a.start - b.start);

      const paraNoteMatches = placed
        .filter((c) => c.paragraphIndex === pIdx && c.asParagraphNote)
        .sort((a, b) => a.start - b.start);

      const segments: EssaySegment[] = [];
      const inlineNumbered: NumberedWritingAnnotation[] = [];
      let cursor = 0;

      for (const item of inlineMatches) {
        if (item.start < cursor) continue;
        if (item.start > cursor) {
          segments.push({
            text: originalText.slice(cursor, item.start),
            annotation: null,
          });
        }
        const numbered: NumberedWritingAnnotation = {
          ...item.annotation,
          displayNumber: nextNumber,
          startOffset: item.start,
          endOffset: item.end,
          paragraphIndex: pIdx,
        };
        nextNumber += 1;
        usedCategorySet.add(numbered.category);
        segments.push({
          text: originalText.slice(item.start, item.end),
          annotation: numbered,
        });
        inlineNumbered.push(numbered);
        cursor = item.end;
      }

      if (cursor < originalText.length) {
        segments.push({
          text: originalText.slice(cursor),
          annotation: null,
        });
      }

      const paragraphNotes: NumberedWritingAnnotation[] = paraNoteMatches.map(
        (item) => {
          const numbered: NumberedWritingAnnotation = {
            ...item.annotation,
            displayNumber: nextNumber,
            startOffset: item.start,
            endOffset: item.end,
            paragraphIndex: pIdx,
          };
          nextNumber += 1;
          usedCategorySet.add(numbered.category);
          return numbered;
        }
      );

      const estimatedLines = Math.max(2, Math.ceil(originalText.length / 48));
      const allParaAnnotations = [...inlineNumbered, ...paragraphNotes];
      const maxSideCards = Math.min(
        allParaAnnotations.length,
        Math.max(3, Math.ceil(estimatedLines / 2.4)),
        5
      );

      return {
        index: pIdx,
        originalText,
        segments,
        paragraphNotes,
        sideAnnotations: allParaAnnotations.slice(0, maxSideCards),
        belowAnnotations: allParaAnnotations.slice(maxSideCards),
        estimatedLines,
      };
    }
  );

  const unmatchedAnnotations: NumberedWritingAnnotation[] = unmatchedRaw.map(
    (ann) => {
      const numbered: NumberedWritingAnnotation = {
        ...ann,
        displayNumber: nextNumber,
        startOffset: null,
        endOffset: null,
        paragraphIndex: null,
      };
      nextNumber += 1;
      usedCategorySet.add(numbered.category);
      return numbered;
    }
  );

  const usedCategories = WRITING_CATEGORY_ORDER.filter((cat) =>
    usedCategorySet.has(cat)
  );

  return {
    paragraphs,
    unmatchedAnnotations,
    usedCategories,
    totalCount: nextNumber - 1,
  };
}

/**
 * Chuẩn hóa "Lời nhắn của giáo viên" cho Writing thành danh sách bullet point sạch:
 * loại bỏ mọi rating CEFR (tổng thể & từng kỹ năng), điểm tổng /20, điểm thành phần /5,
 * số từ, nhãn tiêu chí cũ (Content/CA/Org/Lang/Giao tiếp/Mạch lạc/Ngôn ngữ) và ký tự đầu dòng thừa.
 */
export function formatWritingFeedbackBullets(
  rawFeedback: string | null | undefined,
  studentCode?: string
): string[] {
  const raw = (rawFeedback ?? "").trim();
  if (!raw) return [];

  // Loại bỏ các đoạn header cũ dạng "Điểm: .../20 (...) | Content: .../5 ... (N từ)."
  const normalized = raw
    .replace(
      /Điểm\s*:\s*\d+\s*\/\s*20\s*(?:\([^)]*\))?\s*\|[^.\n]*\.?\s*/gi,
      ""
    )
    .replace(
      /(?:^|[|\n;])\s*(?:Content|CA|Org|Lang|Giao tiếp|Mạch lạc|Ngôn ngữ|Communicative Achievement|Organisation|Language)\s*:\s*(?:\d+\s*\/\s*5|N\/A)\s*(?:[·|,;\-]?\s*)/gi,
      "\n"
    )
    .replace(/\(\s*TB\s+[\d.,]+\s*[—–-][^)]*\)/gi, "")
    .replace(
      /\bCEFR\s*:?\s*(?:C2|C1|B2\+?|B1\+?|A2\+?|A1|Chưa xếp mức)?\b/gi,
      ""
    )
    .replace(
      /\b(?:trình độ|mức(?:\s*độ)?)\s*(?:CEFR\s*)?(?:C2|C1|B2\+?|B1\+?|A2\+?|A1)\b/gi,
      ""
    )
    .replace(/\(\s*\d+\s*từ\s*\)/gi, "")
    .replace(/\b\d+\s*\/\s*20\b/g, "")
    .replace(/\b(?:TB|Điểm)\s*:?\s*\d+(?:[.,]\d+)?\s*(?:\/\s*5)?/gi, "")
    .replace(/\bƯu tiên sửa\s*:\s*/gi, "\n");

  // Nếu còn phần "A / B / C" trên 1 dòng từ format cũ, tách thành từng bullet riêng
  const expandedLines: string[] = [];
  for (const rawLine of normalized.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (
      /^Ưu tiên sửa/i.test(raw) ||
      (trimmed.includes(" / ") &&
        !trimmed.startsWith("•") &&
        !trimmed.startsWith("-") &&
        !trimmed.startsWith("*"))
    ) {
      for (const part of trimmed.split(/\s+\/\s+/)) {
        expandedLines.push(part);
      }
    } else {
      expandedLines.push(trimmed);
    }
  }

  const bullets: string[] = [];
  for (const line of expandedLines) {
    let cleaned = line
      .replace(/^\s*(?:[•\-*·▪◦]+|\d+[.)])\s*/, "")
      .replace(/^\s*\|\s*/, "")
      .replace(/\s*\|\s*$/, "")
      .trim();

    cleaned = cleanWritingPdfText(cleaned, studentCode);

    // Bỏ dòng chỉ còn lại mức CEFR đứng một mình hoặc dấu câu rời
    if (
      !cleaned ||
      /^(?:C2|C1|B2\+?|B1\+?|A2\+?|A1)$/i.test(cleaned) ||
      /^[\d\s.,;:|/—–-]+$/.test(cleaned)
    ) {
      continue;
    }

    bullets.push(cleaned);
  }

  return bullets;
}
