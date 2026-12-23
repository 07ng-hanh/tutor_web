import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { getBeVietnamProFontPaths } from "@/lib/reports/fonts";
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
import {
  CheckBadgeIcon,
  InlineCorrectionArrow,
  MarginConnectorArrow,
  OverflowPointerIcon,
} from "@/lib/reports/writing-pdf-svg";
import {
  buildDefaultWritingComment,
  type B1WriteGrading,
  type WritingImprovementPoint,
} from "@/lib/schemas/submission-analysis";

export interface WritingFeedbackPdfProps {
  studentName: string;
  studentCode?: string;
  sessionNumber: number | null;
  sessionDate: string | null;
  taskPrompt: string;
  studentText: string;
  grading: B1WriteGrading;
  teacherFeedback: string | null;
}

const CRITERION_SHORT_LABELS: Record<string, string> = {
  content: "Content (Nội dung)",
  communicative_achievement: "Giao tiếp",
  organisation: "Mạch lạc",
  language: "Ngôn ngữ",
};

const TASK_TYPE_LABELS: Record<string, string> = {
  email: "Email",
  article: "Article",
  story: "Story",
};

let fontRegistered = false;

function ensureBeVietnamProFontRegistered() {
  if (fontRegistered) return;
  const { regularPath, boldPath } = getBeVietnamProFontPaths();
  Font.register({
    family: "BeVietnamPro",
    fonts: [
      { src: regularPath, fontWeight: 400 },
      { src: boldPath, fontWeight: 700 },
    ],
  });
  fontRegistered = true;
}

function formatCefrBadge(
  indicativeLevel: string,
  averageBand: number | null
): string {
  if (averageBand !== null) {
    if (averageBand >= 4.5) return "CEFR: B2";
    if (averageBand >= 4.0) return "CEFR: B1+";
    if (averageBand >= 3.0) return "CEFR: B1";
    if (averageBand >= 2.0) return "CEFR: A2+";
    if (averageBand >= 1.0) return "CEFR: A2";
    return "CEFR: A1";
  }

  const matched = indicativeLevel.match(/\b(C2|C1|B2|B1\+|B1|A2\+|A2|A1)\b/i);
  if (matched?.[1]) {
    return `CEFR: ${matched[1].toUpperCase()}`;
  }

  const fallback = cleanWritingPdfText(indicativeLevel);
  return fallback ? `CEFR: ${fallback}` : "CEFR: Chưa xếp mức";
}

function chunkPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "BeVietnamPro",
    fontSize: 8.2,
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 22,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#0F766E",
    paddingBottom: 6,
    marginBottom: 7,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },
  title: {
    fontSize: 12.5,
    fontWeight: 700,
    color: "#0F766E",
  },
  badgeGroup: {
    flexDirection: "row",
    gap: 4,
  },
  badge: {
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 7.4,
    fontWeight: 700,
    color: "#0F766E",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 8,
    color: "#334155",
    marginBottom: 5,
  },
  bold: {
    fontWeight: 700,
    color: "#0F172A",
  },
  scoreStrip: {
    flexDirection: "row",
    gap: 5,
  },
  scoreCell: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  scoreLabel: {
    fontSize: 7.2,
    color: "#334155",
    fontWeight: 700,
  },
  scoreValue: {
    fontSize: 7.8,
    color: "#0F766E",
    fontWeight: 700,
  },
  promptBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderLeftWidth: 3,
    borderLeftColor: "#0F766E",
    borderRadius: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  blockHeading: {
    fontSize: 8,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 3,
  },
  promptText: {
    fontSize: 7.9,
    lineHeight: 1.42,
    color: "#1E293B",
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 4,
    paddingVertical: 3.5,
    paddingHorizontal: 7,
    marginBottom: 6,
  },
  legendTitle: {
    fontSize: 7.2,
    fontWeight: 700,
    color: "#475569",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  legendSwatch: {
    width: 8,
    height: 8,
    borderRadius: 2,
    borderWidth: 0.7,
  },
  legendLabel: {
    fontSize: 7.1,
    color: "#1E293B",
    fontWeight: 700,
  },
  columnHeaders: {
    flexDirection: "row",
    marginBottom: 4,
  },
  leftHeaderCol: {
    width: "53%",
    paddingRight: 4,
  },
  rightHeaderCol: {
    width: "47%",
    paddingLeft: 18,
  },
  columnHeaderText: {
    fontSize: 7.5,
    fontWeight: 700,
    color: "#0F766E",
    textTransform: "uppercase",
  },
  paraGroup: {
    marginBottom: 6,
  },
  paraRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  paperCol: {
    width: "53%",
    backgroundColor: "#FFFDF7",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderLeftWidth: 2.5,
    borderLeftColor: "#FDA4AF",
    borderRadius: 4,
    paddingVertical: 7,
    paddingHorizontal: 9,
  },
  paperText: {
    fontSize: 9,
    lineHeight: 1.72,
    color: "#0F172A",
  },
  inlineBadgeSpacer: {
    fontSize: 7,
    color: "#0F172A",
  },
  paperParaTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 5,
    paddingTop: 4,
    borderTopWidth: 0.7,
    borderTopColor: "#E2E8F0",
  },
  paraTagPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: 3,
    borderWidth: 0.7,
    paddingHorizontal: 4,
    paddingVertical: 1.5,
  },
  paraTagNum: {
    fontSize: 6.2,
    fontWeight: 700,
    color: "#FFFFFF",
    borderRadius: 6,
    paddingHorizontal: 3,
    paddingVertical: 0.5,
  },
  paraTagText: {
    fontSize: 6.6,
    fontWeight: 700,
  },
  marginCol: {
    width: "47%",
    flexDirection: "column",
    gap: 4,
  },
  marginCardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  arrowWrap: {
    width: 18,
    paddingTop: 5,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    flexDirection: "column",
    borderWidth: 0.8,
    borderRadius: 4,
    paddingVertical: 4.5,
    paddingHorizontal: 6,
  },
  cardTopRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 3.5,
    marginBottom: 2.5,
  },
  categoryPill: {
    fontSize: 6.2,
    fontWeight: 700,
    paddingHorizontal: 3.5,
    paddingVertical: 1,
    borderRadius: 2.5,
    borderWidth: 0.5,
  },
  shortLabelText: {
    fontSize: 7.2,
    fontWeight: 700,
    color: "#0F172A",
    flexShrink: 1,
  },
  scopeText: {
    fontSize: 6.3,
    color: "#475569",
    fontWeight: 700,
  },
  diffInlineRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 3,
    marginBottom: 2,
  },
  diffStack: {
    flexDirection: "column",
    marginBottom: 2,
    gap: 1.5,
  },
  diffFixLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 3,
  },
  wrongText: {
    fontSize: 7.1,
    fontWeight: 700,
    color: "#B91C1C",
    textDecoration: "line-through",
    lineHeight: 1.32,
  },
  fixText: {
    fontSize: 7.1,
    fontWeight: 700,
    color: "#0F766E",
    lineHeight: 1.32,
    flexShrink: 1,
  },
  explanationText: {
    fontSize: 6.9,
    lineHeight: 1.38,
    color: "#1E293B",
  },
  belowBlock: {
    marginTop: 5,
    paddingLeft: 4,
  },
  belowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 3,
  },
  belowHeaderText: {
    fontSize: 6.9,
    fontWeight: 700,
    color: "#475569",
  },
  belowCardStack: {
    flexDirection: "column",
    gap: 4,
  },
  belowCardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  belowHalfBox: {
    width: "49%",
    borderWidth: 0.8,
    borderRadius: 4,
    paddingVertical: 4.5,
    paddingHorizontal: 6,
  },
  twoColGridRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  gridCardHalf: {
    width: "49.2%",
  },
  gridSpacer: {
    width: "49.2%",
    height: 1,
  },
  unmatchedBox: {
    marginTop: 4,
    marginBottom: 7,
  },
  emptyEssayBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    padding: 8,
    marginBottom: 7,
  },
  missingPointsBox: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderLeftWidth: 3,
    borderLeftColor: "#D97706",
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 8,
    marginBottom: 7,
  },
  improvementsBox: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 5,
    backgroundColor: "#F0FDFA",
    paddingVertical: 7,
    paddingHorizontal: 9,
  },
  improvementsHeading: {
    fontSize: 9,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: "#CCFBF1",
    paddingBottom: 3,
  },
  improvementItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 0.7,
    borderColor: "#CCFBF1",
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 7,
    marginBottom: 4,
  },
  improvementNum: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: "#0F766E",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
    flexShrink: 0,
  },
  improvementNumText: {
    fontSize: 7.4,
    fontWeight: 700,
    color: "#FFFFFF",
    lineHeight: 1,
  },
  numCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  numCircleText: {
    fontSize: 6.4,
    fontWeight: 700,
    color: "#FFFFFF",
    lineHeight: 1,
  },
  improvementBody: {
    flex: 1,
    gap: 1.5,
  },
  improvementTitle: {
    fontSize: 7.9,
    fontWeight: 700,
    color: "#0F172A",
  },
  improvementDetail: {
    fontSize: 7.2,
    lineHeight: 1.35,
    color: "#334155",
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
    marginTop: 1.5,
  },
  tipText: {
    flex: 1,
    fontSize: 7.1,
    lineHeight: 1.32,
    color: "#0F766E",
    fontWeight: 700,
  },
  bottomRow: {
    flexDirection: "row",
    gap: 7,
    marginTop: 6,
  },
  strengthsBox: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    paddingVertical: 5.5,
    paddingHorizontal: 7.5,
  },
  strengthItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
    marginBottom: 2.5,
  },
  strengthText: {
    flex: 1,
    fontSize: 7.2,
    lineHeight: 1.35,
    color: "#1E293B",
  },
  teacherNoteBox: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderLeftWidth: 3,
    borderLeftColor: "#0F766E",
    borderRadius: 4,
    paddingVertical: 5.5,
    paddingHorizontal: 7.5,
  },
  noteText: {
    fontSize: 7.2,
    lineHeight: 1.38,
    color: "#1E293B",
  },
});

function AnnotationCardContent({ item }: { item: NumberedWritingAnnotation }) {
  const palette = WRITING_CATEGORY_META[item.category];
  const maxWidth = item.quote.length + item.correction_en.length;
  const isLongComparison = maxWidth > 38;
  const showScope = item.scope === "sentence" || item.scope === "paragraph";

  return (
    <>
      <View style={styles.cardTopRow}>
        <View style={[styles.numCircle, { backgroundColor: palette.ink }]}>
          <Text style={styles.numCircleText}>{item.displayNumber}</Text>
        </View>
        <Text
          style={[
            styles.categoryPill,
            {
              backgroundColor: palette.highlightBg,
              borderColor: palette.border,
              color: palette.ink,
            },
          ]}
        >
          {palette.labelVi}
        </Text>
        <Text style={styles.shortLabelText}>{item.short_label_vi}</Text>
        {showScope ? (
          <Text style={styles.scopeText}>
            · {WRITING_SCOPE_LABELS[item.scope]}
          </Text>
        ) : null}
      </View>

      {isLongComparison ? (
        <View style={styles.diffStack}>
          <Text style={styles.wrongText}>Gốc: &ldquo;{item.quote}&rdquo;</Text>
          <View style={styles.diffFixLine}>
            <View style={{ paddingTop: 1.5, flexShrink: 0 }}>
              <InlineCorrectionArrow color="#0F766E" />
            </View>
            <Text style={styles.fixText}>Sửa: {item.correction_en}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.diffInlineRow}>
          <Text style={styles.wrongText}>&ldquo;{item.quote}&rdquo;</Text>
          <View style={{ width: 14, flexShrink: 0, paddingTop: 1 }}>
            <InlineCorrectionArrow color="#0F766E" />
          </View>
          <Text style={styles.fixText}>{item.correction_en}</Text>
        </View>
      )}

      <Text style={styles.explanationText}>{item.explanation_vi}</Text>
    </>
  );
}

function AnnotationCard({ item }: { item: NumberedWritingAnnotation }) {
  const palette = WRITING_CATEGORY_META[item.category];

  return (
    <View
      style={[
        styles.cardBody,
        { backgroundColor: palette.cardBg, borderColor: palette.border },
      ]}
    >
      <AnnotationCardContent item={item} />
    </View>
  );
}

function CompactAnnotationCard({
  item,
}: {
  item: NumberedWritingAnnotation;
}) {
  const pal = WRITING_CATEGORY_META[item.category];
  const showScope = item.scope === "sentence" || item.scope === "paragraph";
  return (
    <View
      style={{
        width: "49%",
        backgroundColor: pal.cardBg,
        borderColor: pal.border,
        borderWidth: 0.8,
        borderRadius: 4,
        paddingVertical: 5,
        paddingHorizontal: 6.5,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 3.5,
          marginBottom: 2.5,
        }}
      >
        <View style={[styles.numCircle, { backgroundColor: pal.ink }]}>
          <Text style={styles.numCircleText}>{item.displayNumber}</Text>
        </View>
        <Text
          style={[
            styles.categoryPill,
            {
              backgroundColor: pal.highlightBg,
              borderColor: pal.border,
              color: pal.ink,
            },
          ]}
        >
          {pal.labelVi}
        </Text>
        <Text
          style={{
            fontSize: 7.1,
            fontWeight: 700,
            color: "#0F172A",
            flex: 1,
          }}
        >
          {item.short_label_vi}
          {showScope ? ` · ${WRITING_SCOPE_LABELS[item.scope]}` : ""}
        </Text>
      </View>

      <Text
        style={{
          fontSize: 7,
          fontWeight: 700,
          color: "#B91C1C",
          textDecoration: "line-through",
          lineHeight: 1.32,
          marginBottom: 1.5,
        }}
      >
        Gốc: &ldquo;{item.quote}&rdquo;
      </Text>
      <Text
        style={{
          fontSize: 7,
          fontWeight: 700,
          color: "#0F766E",
          lineHeight: 1.32,
          marginBottom: 2,
        }}
      >
        Sửa: {item.correction_en}
      </Text>
      <Text
        style={{
          fontSize: 6.9,
          lineHeight: 1.36,
          color: "#1E293B",
        }}
      >
        {item.explanation_vi}
      </Text>
    </View>
  );
}

function buildImprovementItems(
  grading: B1WriteGrading,
  studentCode?: string
): WritingImprovementPoint[] {
  if (grading.main_improvements_vi && grading.main_improvements_vi.length > 0) {
    return grading.main_improvements_vi
      .map((item) => ({
        title_vi: cleanWritingPdfText(item.title_vi, studentCode),
        detail_vi: cleanWritingPdfText(item.detail_vi, studentCode),
        action_tip_vi: cleanWritingPdfText(item.action_tip_vi, studentCode),
      }))
      .filter((item) => item.title_vi.length > 0 || item.detail_vi.length > 0);
  }

  return grading.top_3_priorities_vi
    .map((priority, idx) => ({
      title_vi: `Ưu tiên cải thiện ${idx + 1}`,
      detail_vi: cleanWritingPdfText(priority, studentCode),
      action_tip_vi: "",
    }))
    .filter((item) => item.detail_vi.length > 0);
}

export function WritingFeedbackPdfDocument({
  studentName,
  studentCode,
  sessionNumber,
  sessionDate,
  taskPrompt,
  studentText,
  grading,
  teacherFeedback,
}: WritingFeedbackPdfProps) {
  ensureBeVietnamProFontRegistered();

  const cleanedPrompt = cleanMultilinePdfText(taskPrompt, studentCode);
  const cleanedStudentText = cleanMultilinePdfText(studentText, studentCode);
  const resolvedAnnotations = resolveWritingAnnotations(grading, studentCode);
  const layout = buildAnnotatedEssayLayout(
    cleanedStudentText,
    resolvedAnnotations
  );

  const legendCategories =
    layout.usedCategories.length > 0
      ? layout.usedCategories
      : WRITING_CATEGORY_ORDER;

  const cefrBadge = formatCefrBadge(
    grading.indicative_level,
    grading.average_band
  );
  const taskTypeLabel = TASK_TYPE_LABELS[grading.task_type] ?? grading.task_type;
  const sessionMeta =
    sessionNumber !== null
      ? `Buổi ${sessionNumber}${sessionDate ? ` (${sessionDate})` : ""}`
      : sessionDate
        ? `Ngày: ${sessionDate}`
        : "";

  const improvements = buildImprovementItems(grading, studentCode);
  const keepImprovementsTogether = improvements.length <= 4;

  const missingPoints = grading.content_points_check
    .filter((pt) => pt.status !== "covered")
    .map((pt) => ({
      point: cleanWritingPdfText(pt.point, studentCode),
      status: pt.status,
    }))
    .filter((pt) => pt.point.length > 0);

  const strengths = grading.criteria
    .flatMap((c) => c.strengths)
    .map((s) => ({
      quote: cleanWritingPdfText(s.quote, studentCode),
      note: cleanWritingPdfText(s.note_vi, studentCode),
    }))
    .filter((s) => s.note.length > 0)
    .slice(0, 3);

  const defaultComment = cleanWritingPdfText(
    buildDefaultWritingComment(grading),
    studentCode
  );
  const cleanedTeacherFeedback = cleanWritingPdfText(
    teacherFeedback,
    studentCode
  );
  const showTeacherNote =
    cleanedTeacherFeedback.length > 0 &&
    cleanedTeacherFeedback !== defaultComment;

  const allUnmatched = layout.unmatchedAnnotations;

  return (
    <Document title={`Phiếu chấm và sửa bài Writing - ${studentName}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.title}>PHIẾU CHẤM VÀ SỬA BÀI VIẾT</Text>
            <View style={styles.badgeGroup}>
              <Text style={styles.badge}>
                Part {grading.part} · {taskTypeLabel} · {grading.word_count} từ
              </Text>
              <Text style={styles.badge}>{cefrBadge}</Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <Text>
              Học sinh: <Text style={styles.bold}>{studentName}</Text>
            </Text>
            {sessionMeta ? <Text>{sessionMeta}</Text> : null}
          </View>
          <View style={styles.scoreStrip}>
            {grading.criteria.map((c) => (
              <View key={c.id} style={styles.scoreCell}>
                <Text style={styles.scoreLabel}>
                  {CRITERION_SHORT_LABELS[c.id] ?? c.id}
                </Text>
                <Text style={styles.scoreValue}>
                  {c.score !== null ? `${c.score}/5` : "N/A"}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {cleanedPrompt.length > 0 ? (
          <View style={styles.promptBox}>
            <Text style={styles.blockHeading}>ĐỀ BÀI</Text>
            <Text style={styles.promptText}>{cleanedPrompt}</Text>
          </View>
        ) : null}

        <View style={styles.legendRow}>
          <Text style={styles.legendTitle}>Phân loại lỗi:</Text>
          {legendCategories.map((cat) => {
            const palette = WRITING_CATEGORY_META[cat];
            return (
              <View key={cat} style={styles.legendItem}>
                <View
                  style={[
                    styles.legendSwatch,
                    {
                      backgroundColor: palette.highlightBg,
                      borderColor: palette.ink,
                    },
                  ]}
                />
                <Text style={styles.legendLabel}>{palette.labelVi}</Text>
              </View>
            );
          })}
        </View>

        {cleanedStudentText.length > 0 ? (
          <View>
            <View style={styles.columnHeaders}>
              <View style={styles.leftHeaderCol}>
                <Text style={styles.columnHeaderText}>
                  Bài làm của học sinh (giữ nguyên nguyên văn)
                </Text>
              </View>
              <View style={styles.rightHeaderCol}>
                <Text style={styles.columnHeaderText}>
                  Chú thích &amp; cách sửa của giáo viên
                </Text>
              </View>
            </View>

            {layout.paragraphs.map((para) => {
              const firstParaNote = para.paragraphNotes[0];
              const leftBorderColor = firstParaNote
                ? WRITING_CATEGORY_META[firstParaNote.category].ink
                : "#FDA4AF";
              const approxHeight = Math.max(
                para.estimatedLines * 15,
                para.sideAnnotations.length * 64
              );

              return (
                <View key={para.index} style={styles.paraGroup}>
                  <View style={styles.paraRow} wrap={approxHeight > 460}>
                    <View
                      style={[
                        styles.paperCol,
                        { borderLeftColor: leftBorderColor },
                      ]}
                    >
                      <Text style={styles.paperText}>
                        {para.segments.map((seg, sIdx) => {
                          if (!seg.annotation) {
                            return <Text key={sIdx}>{seg.text}</Text>;
                          }
                          const pal =
                            WRITING_CATEGORY_META[seg.annotation.category];
                          return (
                            <Text key={sIdx}>
                              <Text
                                style={{
                                  backgroundColor: pal.highlightBg,
                                  color: pal.ink,
                                  textDecoration: "underline",
                                  fontWeight: 700,
                                }}
                              >
                                {seg.text}
                              </Text>
                              <Text style={styles.inlineBadgeSpacer}> </Text>
                              <Text
                                style={{
                                  backgroundColor: pal.ink,
                                  color: "#FFFFFF",
                                  fontSize: 6.4,
                                  fontWeight: 700,
                                }}
                              >
                                {` ${seg.annotation.displayNumber} `}
                              </Text>
                              <Text style={styles.inlineBadgeSpacer}> </Text>
                            </Text>
                          );
                        })}
                      </Text>

                      {para.paragraphNotes.length > 0 ? (
                        <View style={styles.paperParaTags}>
                          {para.paragraphNotes.map((note) => {
                            const pal = WRITING_CATEGORY_META[note.category];
                            return (
                              <View
                                key={note.displayNumber}
                                style={[
                                  styles.paraTagPill,
                                  {
                                    backgroundColor: pal.highlightBg,
                                    borderColor: pal.border,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.paraTagNum,
                                    { backgroundColor: pal.ink },
                                  ]}
                                >
                                  {note.displayNumber}
                                </Text>
                                <Text
                                  style={[
                                    styles.paraTagText,
                                    { color: pal.ink },
                                  ]}
                                >
                                  {WRITING_SCOPE_LABELS[note.scope]}:{" "}
                                  {note.short_label_vi}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.marginCol}>
                      {para.sideAnnotations.map((ann) => {
                        const pal = WRITING_CATEGORY_META[ann.category];
                        return (
                          <View
                            key={ann.displayNumber}
                            style={styles.marginCardRow}
                            wrap={false}
                          >
                            <View style={styles.arrowWrap}>
                              <MarginConnectorArrow color={pal.ink} />
                            </View>
                            <AnnotationCard item={ann} />
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {para.belowAnnotations.length > 0 ? (
                    <View
                      style={styles.belowBlock}
                      wrap={para.belowAnnotations.length > 4}
                    >
                      <View style={styles.belowHeader}>
                        <OverflowPointerIcon color="#64748B" />
                        <Text style={styles.belowHeaderText}>
                          Chú thích tiếp theo của đoạn trên
                        </Text>
                      </View>
                      {chunkPairs(para.belowAnnotations).map((pair, rIdx) => (
                        <View key={rIdx} style={styles.twoColGridRow} wrap={false}>
                          {pair.map((ann) => (
                            <CompactAnnotationCard
                              key={ann.displayNumber}
                              item={ann}
                            />
                          ))}
                          {pair.length === 1 ? (
                            <View style={styles.gridSpacer} />
                          ) : null}
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyEssayBox}>
            <Text style={styles.promptText}>
              Chưa có văn bản OCR bài làm để đánh dấu trực tiếp.
            </Text>
          </View>
        )}

        {allUnmatched.length > 0 ? (
          <View
            style={styles.unmatchedBox}
            wrap={allUnmatched.length > 4}
          >
            <Text style={styles.blockHeading}>Ghi chú sửa lỗi bổ sung</Text>
            {chunkPairs(allUnmatched).map((pair, rIdx) => (
              <View key={rIdx} style={styles.twoColGridRow} wrap={false}>
                {pair.map((ann) => (
                  <CompactAnnotationCard key={ann.displayNumber} item={ann} />
                ))}
                {pair.length === 1 ? <View style={styles.gridSpacer} /> : null}
              </View>
            ))}
          </View>
        ) : null}

        {missingPoints.length > 0 ? (
          <View style={styles.missingPointsBox} wrap={false}>
            <Text style={[styles.blockHeading, { color: "#B45309" }]}>
              Ý trong đề bài còn thiếu hoặc chưa đầy đủ
            </Text>
            {missingPoints.map((pt, idx) => (
              <Text key={idx} style={styles.promptText}>
                • {pt.point} ({pt.status === "missing" ? "chưa viết" : "chưa đủ ý"})
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.improvementsBox} wrap={!keepImprovementsTogether}>
          <Text style={styles.improvementsHeading}>
            ĐIỂM CẦN CẢI THIỆN CHÍNH
          </Text>
          {improvements.length === 0 ? (
            <Text style={styles.improvementDetail}>
              Bài viết thể hiện tốt các yêu cầu chính. Tiếp tục rà soát lại chính
              tả và dấu câu trước khi nộp bài.
            </Text>
          ) : (
            improvements.map((item, idx) => (
              <View key={idx} style={styles.improvementItem} wrap={false}>
                <View style={styles.improvementNum}>
                  <Text style={styles.improvementNumText}>{idx + 1}</Text>
                </View>
                <View style={styles.improvementBody}>
                  <Text style={styles.improvementTitle}>{item.title_vi}</Text>
                  <Text style={styles.improvementDetail}>{item.detail_vi}</Text>
                  {item.action_tip_vi.length > 0 ? (
                    <View style={styles.tipRow}>
                      <View style={{ paddingTop: 1 }}>
                        <CheckBadgeIcon color="#0F766E" />
                      </View>
                      <Text style={styles.tipText}>
                        Cách áp dụng: {item.action_tip_vi}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </View>

        {strengths.length > 0 || showTeacherNote ? (
          <View style={styles.bottomRow} wrap={false}>
            {strengths.length > 0 ? (
              <View style={styles.strengthsBox}>
                <Text style={styles.blockHeading}>Điểm làm tốt trong bài</Text>
                {strengths.map((s, idx) => (
                  <View key={idx} style={styles.strengthItem}>
                    <View style={{ paddingTop: 1.5 }}>
                      <CheckBadgeIcon color="#0F766E" />
                    </View>
                    <Text style={styles.strengthText}>
                      {s.quote ? (
                        <Text style={styles.bold}>&ldquo;{s.quote}&rdquo; — </Text>
                      ) : null}
                      {s.note}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            {showTeacherNote ? (
              <View style={styles.teacherNoteBox}>
                <Text style={styles.blockHeading}>Lời nhắn của giáo viên</Text>
                <Text style={styles.noteText}>{cleanedTeacherFeedback}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}
