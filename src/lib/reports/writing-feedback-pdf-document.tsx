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
  studentCode: string;
  sessionNumber: number | null;
  sessionDate: string | null;
  title: string;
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

function clipText(raw: string | null | undefined, maxLength: number): string {
  const clean = (raw ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, Math.max(0, maxLength - 1)).trimEnd()}...`;
}

interface CorrectionItem {
  quote: string;
  issueType: string;
  explanationVi: string;
  fixEn: string;
  rank: number;
}

function collectTopCorrections(grading: B1WriteGrading): CorrectionItem[] {
  const collected: CorrectionItem[] = [];
  const seenQuotes = new Set<string>();

  for (const criterion of grading.criteria) {
    for (const weakness of criterion.weaknesses) {
      const normalizedKey = weakness.quote.trim().toLowerCase();
      if (!normalizedKey || seenQuotes.has(normalizedKey)) continue;
      seenQuotes.add(normalizedKey);
      collected.push({
        quote: weakness.quote,
        issueType: weakness.issue_type,
        explanationVi: weakness.explanation_vi,
        fixEn: weakness.suggested_fix_en,
        rank: ISSUE_SEVERITY_RANK[weakness.impact] ?? 2,
      });
    }
  }

  collected.sort((a, b) => a.rank - b.rank);

  if (collected.length < 6) {
    for (const badLink of grading.linking_devices.used_incorrectly) {
      const normalizedKey = badLink.quote.trim().toLowerCase();
      if (!normalizedKey || seenQuotes.has(normalizedKey)) continue;
      seenQuotes.add(normalizedKey);
      collected.push({
        quote: badLink.quote,
        issueType: "linking_device",
        explanationVi: badLink.problem_vi,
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
    fontSize: 8.5,
    paddingTop: 22,
    paddingBottom: 18,
    paddingHorizontal: 26,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
    justifyContent: "space-between",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#0F766E",
    paddingBottom: 7,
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
    fontSize: 13.5,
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
    fontSize: 8.5,
    color: "#334155",
  },
  promptLine: {
    marginTop: 4,
    paddingTop: 3,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    fontSize: 8,
    color: "#475569",
    lineHeight: 1.35,
  },
  sectionTitle: {
    fontSize: 9.5,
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
    paddingVertical: 4,
    paddingHorizontal: 6,
    fontSize: 8,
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
  errQuoteCol: { width: "31%", paddingRight: 5 },
  errQuoteText: { color: "#B91C1C", fontWeight: 700 },
  errTypeText: { fontSize: 7.2, color: "#64748B", marginTop: 1 },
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
    marginBottom: 6,
  },
  bodyText: {
    fontSize: 8.2,
    lineHeight: 1.4,
    color: "#1E293B",
    marginBottom: 2.5,
  },
  priorityItem: {
    fontSize: 8.5,
    lineHeight: 1.4,
    color: "#0F172A",
    marginBottom: 3,
  },
  boldInline: {
    fontWeight: 700,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 5,
    fontSize: 7.5,
    color: "#64748B",
  },
});

export function WritingFeedbackPdfDocument({
  studentName,
  studentCode,
  sessionNumber,
  sessionDate,
  title,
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

  const checklist =
    grading.top_3_priorities_vi.length > 0
      ? grading.top_3_priorities_vi.slice(0, 3)
      : teacherFeedback?.trim()
        ? [clipText(teacherFeedback, 160)]
        : [
            "Kiểm tra đủ các ý của đề bài trước khi nộp.",
            "Rà soát thì của động từ, chia ngôi và mạo từ (a/an/the).",
          ];

  const scoreBadge =
    grading.total_score !== null
      ? `${grading.total_score}/20 · ${clipText(grading.indicative_level, 20)}`
      : clipText(grading.indicative_level, 28);

  const metaParts = [
    `Học sinh: ${studentName} (${studentCode})`,
    sessionNumber !== null
      ? `Buổi ${sessionNumber}${sessionDate ? ` (${sessionDate})` : ""}`
      : sessionDate
        ? `Ngày: ${sessionDate}`
        : null,
    `Bài: ${clipText(title, 38)}`,
  ].filter((part): part is string => Boolean(part));

  return (
    <Document title={`Writing Feedback - ${studentCode} - ${title}`}>
      <Page size="A4" style={styles.page}>
        <View>
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <Text style={styles.title}>
                PHIẾU NHẬN XÉT BÀI VIẾT (WRITING FEEDBACK)
              </Text>
              <View style={styles.badgeGroup}>
                <Text style={styles.badge}>
                  Part {grading.part} · {grading.task_type} · {grading.word_count} từ
                </Text>
                <Text style={styles.badge}>{scoreBadge}</Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <Text>{metaParts[0]}</Text>
              <Text>{metaParts.slice(1).join(" · ")}</Text>
            </View>
            {taskPrompt.trim().length > 0 ? (
              <Text style={styles.promptLine}>
                <Text style={styles.boldInline}>Đề bài: </Text>
                {clipText(taskPrompt, 150)}
              </Text>
            ) : null}
          </View>

          <Text style={styles.sectionTitle}>
            1. Điểm từng tiêu chí (B1 Preliminary)
          </Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={{ width: "24%" }}>Tiêu chí</Text>
              <Text style={{ width: "9%" }}>Điểm</Text>
              <Text style={{ width: "67%" }}>Nhận xét ngắn</Text>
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
                  {clipText(c.reason_vi, 130)}
                </Text>
              </View>
            ))}
          </View>

          <Text style={styles.sectionTitle}>
            2. Lỗi sai cần sửa &amp; Cách viết đúng (Ví dụ cụ thể)
          </Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={{ width: "31%" }}>Lỗi trong bài viết</Text>
              <Text style={{ width: "35%" }}>Giải thích lỗi</Text>
              <Text style={{ width: "34%" }}>Cách sửa / Ví dụ đúng</Text>
            </View>
            {corrections.length === 0 ? (
              <View style={styles.tableRow}>
                <Text style={{ width: "100%", color: "#0F766E" }}>
                  Không phát hiện lỗi sai đáng kể — tiếp tục giữ độ chính xác này ở các bài sau!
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
                  <View style={styles.errQuoteCol}>
                    <Text style={styles.errQuoteText}>
                      &ldquo;{clipText(item.quote, 75)}&rdquo;
                    </Text>
                    <Text style={styles.errTypeText}>
                      [{clipText(item.issueType, 28)}]
                    </Text>
                  </View>
                  <Text style={styles.errWhyCol}>
                    {clipText(item.explanationVi, 105)}
                  </Text>
                  <Text style={styles.errFixCol}>
                    -&gt; {clipText(item.fixEn, 95)}
                  </Text>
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
                    • &ldquo;{clipText(s.quote, 42)}&rdquo; —{" "}
                    {clipText(s.note_vi, 68)}
                  </Text>
                ))
              )}
            </View>
            <View style={styles.box}>
              <Text style={styles.sectionTitle}>Từ nối &amp; Ý đề bài</Text>
              <Text style={styles.bodyText}>
                <Text style={styles.boldInline}>Từ nối dùng tốt: </Text>
                {clipText(
                  grading.linking_devices.used_correctly.slice(0, 6).join(", ") ||
                    "Chưa nổi bật",
                  75
                )}
              </Text>
              <Text style={styles.bodyText}>
                <Text style={styles.boldInline}>Nên bổ sung: </Text>
                {clipText(
                  grading.linking_devices.missing_types_vi.slice(0, 3).join(", ") ||
                    "Đã dùng đa dạng",
                  75
                )}
              </Text>
              {grading.content_points_check.length > 0 ? (
                <Text style={styles.bodyText}>
                  <Text style={styles.boldInline}>Ý đề bài: </Text>
                  {missingPoints.length === 0
                    ? "Đã bao phủ các ý chính của đề."
                    : missingPoints
                        .map(
                          (pt) =>
                            `${clipText(pt.point, 40)} (${pt.status === "missing" ? "thiếu" : "chưa đủ"})`
                        )
                        .join("; ")}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.quoteBox}>
            <Text style={styles.sectionTitle}>
              4. Ghi nhớ cho các lần viết sau (Checklist)
            </Text>
            {checklist.map((item, idx) => (
              <Text key={idx} style={styles.priorityItem}>
                <Text style={styles.boldInline}>{idx + 1}. </Text>
                {clipText(item, 145)}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.footer}>
          <Text>
            Phiếu sửa bài Writing 1-1 · Hiểu rõ lỗi sai — Sửa đúng — Ghi nhớ cho
            bài sau
          </Text>
          <Text>Khổ A4 (1 trang)</Text>
        </View>
      </Page>
    </Document>
  );
}
