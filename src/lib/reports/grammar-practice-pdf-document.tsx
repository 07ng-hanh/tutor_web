import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { getBeVietnamProFontPaths } from "@/lib/reports/fonts";
import type { GrammarPracticeSet } from "@/lib/schemas/submission-analysis";

export interface GrammarPracticePdfProps {
  studentName: string;
  sessionNumber: number | null;
  sessionDate: string | null;
  metaLabel?: string;
  practiceSet: GrammarPracticeSet;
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
  sectionTitle: {
    fontSize: 10.2,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 6,
  },
  structuresList: {
    marginBottom: 14,
  },
  structureCard: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    backgroundColor: "#F8FAFC",
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  structureTitle: {
    fontSize: 9.2,
    fontWeight: 700,
    color: "#0F172A",
    marginBottom: 2,
  },
  formulaText: {
    fontSize: 9,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 2,
  },
  explanationText: {
    fontSize: 8.6,
    lineHeight: 1.4,
    color: "#334155",
    marginBottom: 2,
  },
  exampleText: {
    fontSize: 8.6,
    lineHeight: 1.35,
    color: "#1E293B",
  },
  boldInline: {
    fontWeight: 700,
  },
  questionBlock: {
    marginBottom: 9,
  },
  questionPrompt: {
    fontSize: 9.2,
    lineHeight: 1.45,
    color: "#0F172A",
  },
  optionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingLeft: 14,
    marginTop: 3,
  },
  optionItem: {
    fontSize: 8.9,
    color: "#334155",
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

export function GrammarExercisePdfDocument({
  studentName,
  sessionNumber,
  sessionDate,
  metaLabel,
  practiceSet,
}: GrammarPracticePdfProps) {
  ensureBeVietnamProFontRegistered();
  const sessionMeta =
    metaLabel?.trim() || formatSessionMeta(sessionNumber, sessionDate);

  return (
    <Document title={`Bai tap Ngu phap - ${studentName}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>
            BÀI TẬP NGỮ PHÁP (GRAMMAR PRACTICE)
          </Text>
          <View style={styles.metaRow}>
            <Text>Học sinh: {studentName}</Text>
            {sessionMeta ? <Text>{sessionMeta}</Text> : null}
          </View>
        </View>

        {practiceSet.structures.length > 0 ? (
          <View style={styles.structuresList}>
            <Text style={styles.sectionTitle}>
              1. Cấu trúc ngữ pháp đúng cần nắm
            </Text>
            {practiceSet.structures.map((rule, idx) => (
              <View key={idx} style={styles.structureCard} wrap={false}>
                <Text style={styles.structureTitle}>
                  {idx + 1}. {cleanPdfText(rule.ruleTitleEn)}
                </Text>
                <Text style={styles.formulaText}>
                  Cấu trúc đúng: {cleanPdfText(rule.correctFormula)}
                </Text>
                <Text style={styles.explanationText}>
                  {cleanPdfText(rule.explanationVi)}
                </Text>
                <Text style={styles.exampleText}>
                  <Text style={styles.boldInline}>Example: </Text>
                  {cleanPdfText(rule.exampleEn)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View>
          <Text style={styles.sectionTitle}>2. Bài tập thực hành</Text>
          {practiceSet.questions.map((q) => (
            <View key={q.number} style={styles.questionBlock} wrap={false}>
              <Text style={styles.questionPrompt}>
                <Text style={styles.boldInline}>{q.number}. </Text>
                {cleanPdfText(q.promptEn)}
              </Text>
              {q.options.length > 0 ? (
                <View style={styles.optionsRow}>
                  {q.options.map((opt, optIdx) => (
                    <Text key={optIdx} style={styles.optionItem}>
                      {cleanPdfText(opt)}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}

export function GrammarAnswerKeyPdfDocument({
  studentName,
  sessionNumber,
  sessionDate,
  metaLabel,
  practiceSet,
}: GrammarPracticePdfProps) {
  ensureBeVietnamProFontRegistered();
  const sessionMeta =
    metaLabel?.trim() || formatSessionMeta(sessionNumber, sessionDate);

  return (
    <Document title={`Dap an Ngu phap - ${studentName}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>
            ĐÁP ÁN BÀI TẬP NGỮ PHÁP (ANSWER KEY)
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
