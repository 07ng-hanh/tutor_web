import {
  parseSkillBulletSections,
  type SkillBulletGroup,
} from "@/lib/reports/report-format";
import type { ParentReportContent } from "@/lib/schemas/report";

function renderSatoriGroups(groups: SkillBulletGroup[]) {
  if (groups.length === 0) {
    return (
      <div style={{ display: "flex", fontSize: "19px", color: "#64748B" }}>
        Chưa có ghi nhận trong giai đoạn này.
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      {groups.map((group, gIdx) => (
        <div
          key={`${group.heading ?? "general"}-${gIdx}`}
          style={{ display: "flex", flexDirection: "column", gap: "6px" }}
        >
          {group.heading ? (
            <div
              style={{
                display: "flex",
                fontSize: "20px",
                fontWeight: 700,
                color: "#0F172A",
              }}
            >
              {group.heading}
            </div>
          ) : null}
          {group.bullets.map((item, bIdx) => (
            <div
              key={bIdx}
              style={{
                display: "flex",
                flexDirection: "row",
                gap: "10px",
                paddingLeft: "6px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "19px",
                  fontWeight: 700,
                  color: "#0F766E",
                }}
              >
                •
              </div>
              <div
                style={{
                  display: "flex",
                  flex: 1,
                  fontSize: "19px",
                  lineHeight: 1.45,
                  color: "#1E293B",
                }}
              >
                {item}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function A4SatoriTemplate({
  content,
}: {
  content: ParentReportContent;
}) {
  const highlightGroups = parseSkillBulletSections(content.highlights);
  const practiceGroups = parseSkillBulletSections(content.areasToPractice);
  const planGroups = parseSkillBulletSections(content.nextTwoWeeksPlan);
  const tipsGroups = parseSkillBulletSections(content.parentHomeTips);
  const usePlanGrid =
    planGroups.length >= 2 && planGroups.every((g) => g.heading !== null);

  return (
    <div
      style={{
        width: "1240px",
        height: "1754px",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        fontFamily: "Be Vietnam Pro",
        padding: "54px 60px",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "26px" }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderBottom: "4px solid #0F766E",
            paddingBottom: "20px",
            gap: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "34px",
                fontWeight: 700,
                color: "#0F766E",
              }}
            >
              {content.title}
            </div>
            <div
              style={{
                display: "flex",
                backgroundColor: "#F0FDFA",
                border: "2px solid #99F6E4",
                borderRadius: "10px",
                padding: "8px 18px",
                fontSize: "18px",
                fontWeight: 700,
                color: "#0F766E",
              }}
            >
              4 kỹ năng · Nghe · Nói · Đọc · Viết
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "21px",
              color: "#334155",
            }}
          >
            <div style={{ display: "flex", gap: "8px" }}>
              <span>Học sinh:</span>
              <span style={{ fontWeight: 700, color: "#0F172A" }}>
                {content.studentDisplayName}
              </span>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <span>Giai đoạn:</span>
              <span style={{ fontWeight: 700, color: "#0F172A" }}>
                {content.periodLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Highlights + Practice */}
        <div style={{ display: "flex", gap: "24px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#F8FAFC",
              border: "2px solid #CBD5E1",
              borderRadius: "12px",
              padding: "22px 24px",
              gap: "14px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "23px",
                fontWeight: 700,
                color: "#0F766E",
                borderBottom: "1px solid #E2E8F0",
                paddingBottom: "8px",
              }}
            >
              1. Điểm nổi bật
            </div>
            {renderSatoriGroups(highlightGroups)}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#F8FAFC",
              border: "2px solid #CBD5E1",
              borderRadius: "12px",
              padding: "22px 24px",
              gap: "14px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "23px",
                fontWeight: 700,
                color: "#0F766E",
                borderBottom: "1px solid #E2E8F0",
                paddingBottom: "8px",
              }}
            >
              2. Cần tập trung cải thiện
            </div>
            {renderSatoriGroups(practiceGroups)}
          </div>
        </div>

        {/* Next 2 weeks plan */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            border: "2px solid #CBD5E1",
            borderRadius: "12px",
            padding: "22px 24px",
            gap: "14px",
            backgroundColor: "#FFFFFF",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "23px",
              fontWeight: 700,
              color: "#0F766E",
              borderBottom: "1px solid #E2E8F0",
              paddingBottom: "8px",
            }}
          >
            3. Kế hoạch 2 tuần tới
          </div>
          {usePlanGrid ? (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "16px",
              }}
            >
              {planGroups.map((group, gIdx) => (
                <div
                  key={`${group.heading ?? "plan"}-${gIdx}`}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    width: "524px",
                    backgroundColor: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    borderRadius: "10px",
                    padding: "14px 18px",
                    gap: "8px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: "20px",
                      fontWeight: 700,
                      color: "#0F172A",
                    }}
                  >
                    {group.heading}
                  </div>
                  {group.bullets.map((item, bIdx) => (
                    <div
                      key={bIdx}
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        gap: "8px",
                        paddingLeft: "4px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          fontSize: "19px",
                          fontWeight: 700,
                          color: "#0F766E",
                        }}
                      >
                        •
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flex: 1,
                          fontSize: "19px",
                          lineHeight: 1.4,
                          color: "#1E293B",
                        }}
                      >
                        {item}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            renderSatoriGroups(planGroups)
          )}
        </div>

        {/* Parent tips */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#F0FDFA",
            border: "2px solid #99F6E4",
            borderRadius: "12px",
            padding: "22px 24px",
            gap: "14px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "23px",
              fontWeight: 700,
              color: "#0F766E",
              borderBottom: "1px solid #CCFBF1",
              paddingBottom: "8px",
            }}
          >
            4. Gợi ý đồng hành cho phụ huynh ở nhà
          </div>
          {renderSatoriGroups(tipsGroups)}
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          borderTop: "2px solid #E2E8F0",
          paddingTop: "14px",
          fontSize: "17px",
          color: "#64748B",
        }}
      >
        <div>Báo cáo học tập 1-1 · Định kỳ 2 tuần</div>
        <div>4 kỹ năng (Nghe · Nói · Đọc · Viết)</div>
      </div>
    </div>
  );
}
