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
  parseSkillBulletSections,
  type SkillBulletGroup,
} from "@/lib/reports/report-format";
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
    fontSize: 9.2,
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 30,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
    justifyContent: "space-between",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#0F766E",
    paddingBottom: 10,
    marginBottom: 14,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: 700,
    color: "#0F766E",
  },
  badge: {
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 4,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    fontSize: 8.5,
    fontWeight: 700,
    color: "#0F766E",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 9.5,
    color: "#334155",
  },
  metaBold: {
    fontWeight: 700,
    color: "#0F172A",
  },
  twoCol: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  colCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    padding: 11,
    backgroundColor: "#F8FAFC",
  },
  fullCard: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    padding: 11,
    marginBottom: 12,
    backgroundColor: "#FFFFFF",
  },
  tipsCard: {
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 6,
    padding: 11,
    backgroundColor: "#F0FDFA",
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    color: "#0F766E",
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  skillGroup: {
    marginBottom: 7,
  },
  skillHeading: {
    fontSize: 9.2,
    fontWeight: 700,
    color: "#0F172A",
    marginBottom: 2.5,
  },
  bulletRow: {
    flexDirection: "row",
    marginBottom: 2.5,
    paddingLeft: 4,
  },
  bulletDot: {
    width: 10,
    fontSize: 9,
    fontWeight: 700,
    color: "#0F766E",
  },
  bulletText: {
    flex: 1,
    fontSize: 9,
    lineHeight: 1.42,
    color: "#1E293B",
  },
  planGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  planTile: {
    width: "48.8%",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 5,
    padding: 8,
    backgroundColor: "#F8FAFC",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 7,
    fontSize: 8,
    color: "#64748B",
  },
});

function renderGroups(groups: SkillBulletGroup[]) {
  if (groups.length === 0) {
    return (
      <Text style={{ fontSize: 9, color: "#64748B" }}>
        Chưa có ghi nhận trong giai đoạn này.
      </Text>
    );
  }

  return groups.map((group, gIdx) => (
    <View key={`${group.heading ?? "general"}-${gIdx}`} style={styles.skillGroup}>
      {group.heading ? (
        <Text style={styles.skillHeading}>{group.heading}</Text>
      ) : null}
      {group.bullets.map((item, bIdx) => (
        <View key={bIdx} style={styles.bulletRow}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  ));
}

export function A4PdfDocument({ content }: { content: ParentReportContent }) {
  ensureBeVietnamProFontRegistered();

  const highlightGroups = parseSkillBulletSections(content.highlights);
  const practiceGroups = parseSkillBulletSections(content.areasToPractice);
  const planGroups = parseSkillBulletSections(content.nextTwoWeeksPlan);
  const tipsGroups = parseSkillBulletSections(content.parentHomeTips);
  const usePlanGrid =
    planGroups.length >= 2 && planGroups.every((g) => g.heading !== null);

  return (
    <Document title={content.title}>
      <Page size="A4" style={styles.page}>
        <View>
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <Text style={styles.title}>{content.title}</Text>
              <Text style={styles.badge}>4 kỹ năng · Nghe · Nói · Đọc · Viết</Text>
            </View>
            <View style={styles.metaRow}>
              <Text>
                Học sinh:{" "}
                <Text style={styles.metaBold}>{content.studentDisplayName}</Text>
              </Text>
              <Text>
                Giai đoạn:{" "}
                <Text style={styles.metaBold}>{content.periodLabel}</Text>
              </Text>
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.colCard}>
              <Text style={styles.sectionTitle}>1. Điểm nổi bật</Text>
              {renderGroups(highlightGroups)}
            </View>
            <View style={styles.colCard}>
              <Text style={styles.sectionTitle}>2. Cần tập trung cải thiện</Text>
              {renderGroups(practiceGroups)}
            </View>
          </View>

          <View style={styles.fullCard}>
            <Text style={styles.sectionTitle}>3. Kế hoạch 2 tuần tới</Text>
            {usePlanGrid ? (
              <View style={styles.planGrid}>
                {planGroups.map((group, gIdx) => (
                  <View
                    key={`${group.heading ?? "plan"}-${gIdx}`}
                    style={styles.planTile}
                  >
                    <Text style={styles.skillHeading}>{group.heading}</Text>
                    {group.bullets.map((item, bIdx) => (
                      <View key={bIdx} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>•</Text>
                        <Text style={styles.bulletText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            ) : (
              renderGroups(planGroups)
            )}
          </View>

          <View style={styles.tipsCard}>
            <Text style={styles.sectionTitle}>
              4. Gợi ý đồng hành cho phụ huynh ở nhà
            </Text>
            {renderGroups(tipsGroups)}
          </View>
        </View>

        <View style={styles.footer}>
          <Text>Báo cáo học tập 1-1 · Định kỳ 2 tuần</Text>
          <Text>4 kỹ năng (Nghe · Nói · Đọc · Viết)</Text>
        </View>
      </Page>
    </Document>
  );
}
