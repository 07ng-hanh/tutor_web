import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { getBeVietnamProFontPaths } from "@/lib/reports/fonts";
import type { VocabPracticeSet } from "@/lib/schemas/submission-analysis";

export interface VocabPracticePdfProps {
  studentName: string;
  sessionNumber: number | null;
  sessionDate: string | null;
  metaLabel?: string;
  practiceSet: VocabPracticeSet;
}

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
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function formatSessionMeta(
  sessionNumber: number | null,
  sessionDate: string | null
): string {
  if (sessionNumber !== null) {
    return `Buổi ${sessionNumber}${sessionDate ? ` (${sessionDate})` : ""}`;
  }
  return sessionDate ? `Ngày: ${sessionDate}` : "";
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "BeVietnamPro",
    fontSize: 9.2,
    paddingTop: 24,
    paddingBottom: 24,
    paddingHorizontal: 28,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#0F766E",
    paddingBottom: 7,
    marginBottom: 12,
  },
  title: {
    fontSize: 13.5,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.8,
    color: "#334155",
  },
  instructionText: {
    fontSize: 8.8,
    lineHeight: 1.4,
    color: "#334155",
    marginBottom: 10,
  },
  questionBlock: {
    marginBottom: 9,
  },
  questionPrompt: {
    fontSize: 9.2,
    lineHeight: 1.45,
    color: "#0F172A",
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingLeft: 14,
    marginTop: 3,
  },
  optionItem: {
    width: "48%",
    fontSize: 8.9,
    color: "#334155",
    paddingRight: 8,
    marginBottom: 2.5,
  },
  boldInline: {
    fontWeight: 700,
  },
  table: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0F766E",
    color: "#FFFFFF",
    fontWeight: 700,
    fontSize: 8.5,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingVertical: 4.5,
    paddingHorizontal: 6,
    fontSize: 8.5,
    lineHeight: 1.38,
  },
  tableRowAlt: {
    backgroundColor: "#F8FAFC",
  },
  ansNumCol: { width: "9%", fontWeight: 700, color: "#334155" },
  ansKeyCol: { width: "29%", fontWeight: 700, color: "#0F766E", paddingRight: 6 },
  ansWhyCol: { width: "62%", color: "#1E293B" },
});

export function VocabExercisePdfDocument({
  studentName,
  sessionNumber,
  sessionDate,
  metaLabel,
  practiceSet,
}: VocabPracticePdfProps) {
  ensureBeVietnamProFontRegistered();
  const sessionMeta =
    metaLabel?.trim() || formatSessionMeta(sessionNumber, sessionDate);

  return (
    <Document title={`Bai tap Tu vung - ${studentName}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>
            BÀI TẬP TỪ VỰNG (VOCABULARY PRACTICE)
          </Text>
          <View style={styles.metaRow}>
            <Text>Học sinh: {studentName}</Text>
            {sessionMeta ? <Text>{sessionMeta}</Text> : null}
          </View>
        </View>

        <Text style={styles.instructionText}>
          Chọn đáp án đúng nhất (A, B, C hoặc D) để điền vào chỗ trống cho phù
          hợp với nghĩa của câu.
        </Text>

        <View>
          {practiceSet.questions.map((q) => (
            <View key={q.number} style={styles.questionBlock} wrap={false}>
              <Text style={styles.questionPrompt}>
                <Text style={styles.boldInline}>{q.number}. </Text>
                {cleanPdfText(q.promptEn)}
              </Text>
              <View style={styles.optionsGrid}>
                {q.options.map((opt, optIdx) => (
                  <Text key={optIdx} style={styles.optionItem}>
                    {cleanPdfText(opt)}
                  </Text>
                ))}
              </View>
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}

export function VocabAnswerKeyPdfDocument({
  studentName,
  sessionNumber,
  sessionDate,
  metaLabel,
  practiceSet,
}: VocabPracticePdfProps) {
  ensureBeVietnamProFontRegistered();
  const sessionMeta =
    metaLabel?.trim() || formatSessionMeta(sessionNumber, sessionDate);

  return (
    <Document title={`Dap an Tu vung - ${studentName}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>
            ĐÁP ÁN BÀI TẬP TỪ VỰNG (ANSWER KEY)
          </Text>
          <View style={styles.metaRow}>
            <Text>Học sinh: {studentName}</Text>
            {sessionMeta ? <Text>{sessionMeta}</Text> : null}
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={{ width: "9%" }}>Câu</Text>
            <Text style={{ width: "29%" }}>Đáp án đúng</Text>
            <Text style={{ width: "62%" }}>Giải thích ngắn</Text>
          </View>
          {practiceSet.questions.map((q, idx) => (
            <View
              key={q.number}
              style={
                idx % 2 === 1
                  ? [styles.tableRow, styles.tableRowAlt]
                  : styles.tableRow
              }
              wrap={false}
            >
              <Text style={styles.ansNumCol}>{q.number}</Text>
              <Text style={styles.ansKeyCol}>{cleanPdfText(q.answerEn)}</Text>
              <Text style={styles.ansWhyCol}>
                {cleanPdfText(q.explanationVi)}
              </Text>
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}
