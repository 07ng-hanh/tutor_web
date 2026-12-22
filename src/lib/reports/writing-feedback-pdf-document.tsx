import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { getBeVietnamProFontPaths } from "@/lib/reports/fonts";
import type { B1WriteGrading } from "@/lib/schemas/submission-analysis";

export interface WritingFeedbackPdfProps {
  studentName: string;
  sessionNumber: number | null;
  sessionDate: string | null;
  taskPrompt: string;
  grading: B1WriteGrading;
  teacherFeedback: string | null;
}

const CRITERION_LABELS: Record<string, string> = {
  content: "Content (Nội dung)",
  communicative_achievement: "Communicative Ach. (Giao tiếp)",
  organisation: "Organisation (Mạch lạc & liên kết)",
  language: "Language (Từ vựng & ngữ pháp)",
};

const ISSUE_SEVERITY_RANK: Record<string, number> = {
  impedes_meaning: 0,
  noticeable_meaning_clear: 1,
  minor_slip: 2,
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

function cleanPdfText(raw: string | null | undefined): string {
  return (raw ?? "")
    .replace(/\s*\[[^\]]*\]\s*/g, " ")
    .replace(/\bB1\s*Prelim(?:inary)?\b/gi, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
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

  const fallback = cleanPdfText(indicativeLevel);
  return fallback ? `CEFR: ${fallback}` : "CEFR: Chưa xếp mức";
}

interface CorrectionItem {
  quote: string;
  explanationVi: string;
  fixEn: string;
  rank: number;
}

function collectTopCorrections(grading: B1WriteGrading): CorrectionItem[] {
  const collected: CorrectionItem[] = [];
  const seenQuotes = new Set<string>();

  for (const criterion of grading.criteria) {
    for (const weakness of criterion.weaknesses) {
      const cleanedQuote = cleanPdfText(weakness.quote);
      const normalizedKey = cleanedQuote.toLowerCase();
      if (!normalizedKey || seenQuotes.has(normalizedKey)) continue;
      seenQuotes.add(normalizedKey);
      collected.push({
        quote: cleanedQuote,
        explanationVi: cleanPdfText(weakness.explanation_vi),
        fixEn: cleanPdfText(weakness.suggested_fix_en),
        rank: ISSUE_SEVERITY_RANK[weakness.impact] ?? 2,
      });
    }
  }

  collected.sort((a, b) => a.rank - b.rank);

  if (collected.length < 6) {
    for (const badLink of grading.linking_devices.used_incorrectly) {
      const cleanedQuote = cleanPdfText(badLink.quote);
      const normalizedKey = cleanedQuote.toLowerCase();
      if (!normalizedKey || seenQuotes.has(normalizedKey)) continue;
      seenQuotes.add(normalizedKey);
      collected.push({
        quote: cleanedQuote,
        explanationVi: cleanPdfText(badLink.problem_vi),
        fixEn: "Thay bằng từ nối phù hợp mạch câu",
        rank: 1,
      });
      if (collected.length >= 6) break;
    }
  }

  return collected.slice(0, 6);
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "BeVietnamPro",
    fontSize: 8.2,
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 24,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#0F766E",
    paddingBottom: 6,
    marginBottom: 8,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  title: {
    fontSize: 13,
    fontWeight: 700,
    color: "#0F766E",
  },
  badgeGroup: {
    flexDirection: "row",
    gap: 5,
  },
  badge: {
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    fontSize: 8,
    fontWeight: 700,
    color: "#0F766E",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.2,
    color: "#334155",
  },
  promptLine: {
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    fontSize: 8,
    color: "#334155",
    lineHeight: 1.35,
  },
  sectionTitle: {
    fontSize: 9.2,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 4,
  },
  table: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    marginBottom: 8,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0F766E",
    color: "#FFFFFF",
    fontWeight: 700,
    fontSize: 8,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingVertical: 3.5,
    paddingHorizontal: 6,
    fontSize: 7.9,
    lineHeight: 1.35,
  },
  tableRowAlt: {
    backgroundColor: "#F8FAFC",
  },
  critNameCol: { width: "24%", fontWeight: 700, paddingRight: 4 },
  critScoreCol: {
    width: "9%",
    fontWeight: 700,
    color: "#0F766E",
    paddingRight: 4,
  },
  critReasonCol: { width: "67%", color: "#1E293B" },
  errQuoteCol: {
    width: "31%",
    paddingRight: 5,
    color: "#B91C1C",
    fontWeight: 700,
  },
  errWhyCol: { width: "35%", color: "#1E293B", paddingRight: 5 },
  errFixCol: { width: "34%", color: "#0F766E", fontWeight: 700 },
  twoCol: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  box: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 5,
    padding: 7,
    backgroundColor: "#F8FAFC",
  },
  quoteBox: {
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 5,
    padding: 8,
    backgroundColor: "#F0FDFA",
  },
  bodyText: {
    fontSize: 8,
    lineHeight: 1.35,
    color: "#1E293B",
    marginBottom: 2.5,
  },
  priorityItem: {
    fontSize: 8.2,
    lineHeight: 1.35,
    color: "#0F172A",
    marginBottom: 3,
  },
  boldInline: {
    fontWeight: 700,
  },
});

export function WritingFeedbackPdfDocument({
  studentName,
  sessionNumber,
  sessionDate,
  taskPrompt,
  grading,
  teacherFeedback,
}: WritingFeedbackPdfProps) {
  ensureBeVietnamProFontRegistered();

  const corrections = collectTopCorrections(grading);

  const strengths = grading.criteria
    .flatMap((c) => c.strengths)
    .slice(0, 3);

  const missingPoints = grading.content_points_check
    .filter((pt) => pt.status !== "covered")
    .slice(0, 2);

  const cleanedPrompt = cleanPdfText(taskPrompt);
  const cefrBadge = formatCefrBadge(
    grading.indicative_level,
    grading.average_band
  );

  const sessionMeta =
    sessionNumber !== null
      ? `Buổi ${sessionNumber}${sessionDate ? ` (${sessionDate})` : ""}`
      : sessionDate
        ? `Ngày: ${sessionDate}`
        : "";

  const cleanedPriorities = grading.top_3_priorities_vi
    .map((item) => cleanPdfText(item))
    .filter((item) => item.length > 0);

  const cleanedTeacherFeedback = cleanPdfText(teacherFeedback);

  const notesForNextTime =
    cleanedPriorities.length > 0
      ? cleanedPriorities.slice(0, 3)
      : cleanedTeacherFeedback
        ? [cleanedTeacherFeedback]
        : [
            "Kiểm tra đủ các ý của đề bài trước khi nộp.",
            "Rà soát thì của động từ, chia ngôi và mạo từ (a/an/the).",
          ];

  const correctLinking = grading.linking_devices.used_correctly
    .map((item) => cleanPdfText(item))
    .filter((item) => item.length > 0)
    .join(", ");

  const missingLinking = grading.linking_devices.missing_types_vi
    .map((item) => cleanPdfText(item))
    .filter((item) => item.length > 0)
    .join(", ");

  return (
    <Document title={`Phiếu nhận xét Writing - ${studentName}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.title}>
              PHIẾU NHẬN XÉT BÀI VIẾT (WRITING FEEDBACK)
            </Text>
            <View style={styles.badgeGroup}>
              <Text style={styles.badge}>
                Part {grading.part} · {grading.task_type} · {grading.word_count} từ
              </Text>
              <Text style={styles.badge}>{cefrBadge}</Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <Text>Học sinh: {studentName}</Text>
            {sessionMeta ? <Text>{sessionMeta}</Text> : null}
          </View>
          {cleanedPrompt.length > 0 ? (
            <Text style={styles.promptLine}>
              <Text style={styles.boldInline}>Đề bài: </Text>
              {cleanedPrompt}
            </Text>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>1. Điểm từng tiêu chí</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={{ width: "24%" }}>Tiêu chí</Text>
            <Text style={{ width: "9%" }}>Điểm</Text>
            <Text style={{ width: "67%" }}>Nhận xét</Text>
          </View>
          {grading.criteria.map((c, idx) => (
            <View
              key={c.id}
              style={
                idx % 2 === 1
                  ? [styles.tableRow, styles.tableRowAlt]
                  : styles.tableRow
              }
            >
              <Text style={styles.critNameCol}>
                {CRITERION_LABELS[c.id] ?? c.id}
              </Text>
              <Text style={styles.critScoreCol}>
                {c.score !== null ? `${c.score}/5` : "N/A"}
              </Text>
              <Text style={styles.critReasonCol}>
                {cleanPdfText(c.reason_vi)}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>
          2. Lỗi sai cần sửa &amp; Cách viết đúng
        </Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={{ width: "31%" }}>Lỗi trong bài viết</Text>
            <Text style={{ width: "35%" }}>Giải thích lỗi</Text>
            <Text style={{ width: "34%" }}>Cách sửa</Text>
          </View>
          {corrections.length === 0 ? (
            <View style={styles.tableRow}>
              <Text style={{ width: "100%", color: "#0F766E" }}>
                Không phát hiện lỗi sai đáng kể — tiếp tục giữ độ chính xác này ở
                các bài sau!
              </Text>
            </View>
          ) : (
            corrections.map((item, idx) => (
              <View
                key={`${item.quote}-${idx}`}
                style={
                  idx % 2 === 1
                    ? [styles.tableRow, styles.tableRowAlt]
                    : styles.tableRow
                }
              >
                <Text style={styles.errQuoteCol}>
                  &ldquo;{item.quote}&rdquo;
                </Text>
                <Text style={styles.errWhyCol}>{item.explanationVi}</Text>
                <Text style={styles.errFixCol}>-&gt; {item.fixEn}</Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.twoCol}>
          <View style={styles.box}>
            <Text style={styles.sectionTitle}>3. Điểm mạnh nổi bật</Text>
            {strengths.length === 0 ? (
              <Text style={styles.bodyText}>
                Bài viết diễn đạt được ý chính và bám sát chủ đề đề bài.
              </Text>
            ) : (
              strengths.map((s, idx) => (
                <Text key={idx} style={styles.bodyText}>
                  • &ldquo;{cleanPdfText(s.quote)}&rdquo; —{" "}
                  {cleanPdfText(s.note_vi)}
                </Text>
              ))
            )}
          </View>
          <View style={styles.box}>
            <Text style={styles.sectionTitle}>Từ nối &amp; Ý đề bài</Text>
            <Text style={styles.bodyText}>
              <Text style={styles.boldInline}>Từ nối dùng tốt: </Text>
              {correctLinking || "Chưa nổi bật"}
            </Text>
            <Text style={styles.bodyText}>
              <Text style={styles.boldInline}>Nên bổ sung: </Text>
              {missingLinking || "Đã dùng đa dạng"}
            </Text>
            {grading.content_points_check.length > 0 ? (
              <Text style={styles.bodyText}>
                <Text style={styles.boldInline}>Ý đề bài: </Text>
                {missingPoints.length === 0
                  ? "Đã bao phủ các ý chính của đề."
                  : missingPoints
                      .map(
                        (pt) =>
                          `${cleanPdfText(pt.point)} (${pt.status === "missing" ? "thiếu" : "chưa đủ"})`
                      )
                      .join("; ")}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.quoteBox}>
          <Text style={styles.sectionTitle}>
            4. Ghi nhớ cho các lần viết sau
          </Text>
          {notesForNextTime.map((item, idx) => (
            <Text key={idx} style={styles.priorityItem}>
              <Text style={styles.boldInline}>{idx + 1}. </Text>
              {item}
            </Text>
          ))}
        </View>
      </Page>
    </Document>
  );
}
