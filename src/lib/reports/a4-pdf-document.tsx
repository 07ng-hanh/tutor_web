import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { getBeVietnamProFontPaths } from "@/lib/reports/fonts";
import type { ParentReportContent } from "@/lib/schemas/report";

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

const styles = StyleSheet.create({
  page: {
    fontFamily: "BeVietnamPro",
    fontSize: 9.5,
    paddingTop: 26,
    paddingBottom: 24,
    paddingHorizontal: 28,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
    justifyContent: "space-between",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#0F766E",
    paddingBottom: 8,
    marginBottom: 10,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: 700,
    color: "#0F766E",
  },
  badge: {
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 9,
    fontWeight: 700,
    color: "#0F766E",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 9.5,
    color: "#334155",
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 4,
  },
  table: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    marginBottom: 10,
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
  },
  tableRowAlt: {
    backgroundColor: "#F8FAFC",
  },
  colSubject: { width: "10%", fontWeight: 700 },
  colParam: { width: "22%", fontWeight: 700 },
  colPrev: { width: "25%", color: "#475569" },
  colCurr: { width: "28%" },
  colStatus: { width: "15%", fontWeight: 700, color: "#0F766E" },
  twoCol: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 9,
  },
  box: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 5,
    padding: 8,
    backgroundColor: "#F8FAFC",
  },
  boxWhite: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 5,
    padding: 8,
    backgroundColor: "#FFFFFF",
  },
  quoteBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 5,
    padding: 8,
    backgroundColor: "#F0FDFA",
  },
  bodyText: {
    fontSize: 9,
    lineHeight: 1.45,
    color: "#1E293B",
  },
  quoteText: {
    fontSize: 9.5,
    fontWeight: 700,
    lineHeight: 1.45,
    color: "#0F172A",
  },
  vocabWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  vocabChip: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "#F1F5F9",
    fontSize: 8.5,
  },
  fullBox: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 5,
    padding: 8,
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 6,
    fontSize: 8,
    color: "#64748B",
  },
});

export function A4PdfDocument({ content }: { content: ParentReportContent }) {
  ensureBeVietnamProFontRegistered();

  const rows = content.comparisonRows
    .filter((row) => content.subjectCodes.includes(row.subjectCode))
    .slice(0, 14);

  return (
    <Document title={content.title}>
      <Page size="A4" style={styles.page}>
        <View>
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <Text style={styles.title}>{content.title}</Text>
              <Text style={styles.badge}>{content.subjectCodes.join(" + ")}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text>Học sinh: {content.studentDisplayName}</Text>
              <Text>Giai đoạn: {content.periodLabel}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>
            1. So sánh tiến độ kỳ trước và kỳ này
          </Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={{ width: "10%" }}>Môn</Text>
              <Text style={{ width: "22%" }}>Tham số</Text>
              <Text style={{ width: "25%" }}>Kỳ trước</Text>
              <Text style={{ width: "28%" }}>Kỳ này</Text>
              <Text style={{ width: "15%" }}>Đánh giá</Text>
            </View>
            {rows.map((row, idx) => (
              <View
                key={`${row.subjectCode}-${row.parameter}-${idx}`}
                style={
                  idx % 2 === 1
                    ? [styles.tableRow, styles.tableRowAlt]
                    : styles.tableRow
                }
              >
                <Text style={styles.colSubject}>{row.subjectCode}</Text>
                <Text style={styles.colParam}>{row.parameter}</Text>
                <Text style={styles.colPrev}>{row.previousPeriod || "—"}</Text>
                <Text style={styles.colCurr}>{row.currentPeriod || "—"}</Text>
                <Text style={styles.colStatus}>{row.statusText || "—"}</Text>
              </View>
            ))}
          </View>

          <View style={styles.twoCol}>
            <View style={styles.box}>
              <Text style={styles.sectionTitle}>2. Điểm nổi bật</Text>
              <Text style={styles.bodyText}>{content.highlights}</Text>
            </View>
            <View style={styles.box}>
              <Text style={styles.sectionTitle}>3. Điều cần luyện thêm</Text>
              <Text style={styles.bodyText}>{content.areasToPractice}</Text>
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.boxWhite}>
              <Text style={styles.sectionTitle}>4. Từ vựng mới (English)</Text>
              <View style={styles.vocabWrap}>
                {content.newVocabulary.slice(0, 14).map((word, idx) => (
                  <Text key={`${word}-${idx}`} style={styles.vocabChip}>
                    {word}
                  </Text>
                ))}
              </View>
            </View>
            <View style={styles.quoteBox}>
              <Text style={styles.sectionTitle}>5. Một câu tiêu biểu của em</Text>
              <Text style={styles.quoteText}>{content.studentQuote}</Text>
            </View>
          </View>

          <View style={styles.fullBox}>
            <Text style={styles.sectionTitle}>
              6. Gợi ý đồng hành cho phụ huynh ở nhà
            </Text>
            <Text style={styles.bodyText}>{content.parentHomeTips}</Text>
          </View>

          <View style={styles.fullBox}>
            <Text style={styles.sectionTitle}>7. Kế hoạch 2 tuần tới</Text>
            <Text style={styles.bodyText}>{content.nextTwoWeeksPlan}</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text>Báo cáo học tập 1-1 · Gửi phụ huynh định kỳ 2 tuần</Text>
          <Text>Khổ A4 · Tài liệu lưu hành nội bộ</Text>
        </View>
      </Page>
    </Document>
  );
}
