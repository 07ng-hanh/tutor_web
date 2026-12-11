import type { ParentReportContent } from "@/lib/schemas/report";

export function A4SatoriTemplate({
  content,
}: {
  content: ParentReportContent;
}) {
  const filteredRows = content.comparisonRows
    .filter((row) => content.subjectCodes.includes(row.subjectCode))
    .slice(0, 14);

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
        padding: "44px 52px",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderBottom: "3px solid #0F766E",
            paddingBottom: "14px",
            gap: "6px",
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
                fontSize: "26px",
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
                border: "1px solid #99F6E4",
                borderRadius: "8px",
                padding: "6px 14px",
                fontSize: "16px",
                fontWeight: 700,
                color: "#0F766E",
              }}
            >
              {content.subjectCodes.join(" + ")}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "17px",
              color: "#334155",
            }}
          >
            <div>{`Học sinh: ${content.studentDisplayName}`}</div>
            <div>{`Giai đoạn: ${content.periodLabel}`}</div>
          </div>
        </div>

        {/* Comparison Table */}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ fontSize: "18px", fontWeight: 700, color: "#0F172A" }}>
            1. So sánh tiến độ kỳ trước và kỳ này
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              border: "1px solid #CBD5E1",
              borderRadius: "8px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                backgroundColor: "#0F766E",
                color: "#FFFFFF",
                fontSize: "14px",
                fontWeight: 700,
                padding: "9px 12px",
              }}
            >
              <div style={{ width: "80px" }}>Môn</div>
              <div style={{ width: "220px" }}>Tham số</div>
              <div style={{ width: "300px" }}>Kỳ trước</div>
              <div style={{ width: "340px" }}>Kỳ này</div>
              <div style={{ width: "180px" }}>Đánh giá</div>
            </div>

            {filteredRows.map((row, idx) => (
              <div
                key={`${row.subjectCode}-${row.parameter}-${idx}`}
                style={{
                  display: "flex",
                  backgroundColor: idx % 2 === 0 ? "#FFFFFF" : "#F8FAFC",
                  borderTop: "1px solid #E2E8F0",
                  fontSize: "14px",
                  padding: "8px 12px",
                  color: "#0F172A",
                }}
              >
                <div style={{ width: "80px", fontWeight: 700 }}>
                  {row.subjectCode}
                </div>
                <div style={{ width: "220px", fontWeight: 700 }}>
                  {row.parameter}
                </div>
                <div style={{ width: "300px", color: "#475569" }}>
                  {row.previousPeriod || "—"}
                </div>
                <div style={{ width: "340px", fontWeight: 700 }}>
                  {row.currentPeriod || "—"}
                </div>
                <div style={{ width: "180px", color: "#0F766E", fontWeight: 700 }}>
                  {row.statusText || "—"}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Highlights + Practice */}
        <div style={{ display: "flex", gap: "18px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#F8FAFC",
              border: "1px solid #CBD5E1",
              borderRadius: "8px",
              padding: "14px 16px",
              gap: "6px",
            }}
          >
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#0F766E" }}>
              2. Điểm nổi bật
            </div>
            <div style={{ fontSize: "15px", lineHeight: 1.5, color: "#1E293B" }}>
              {content.highlights}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#F8FAFC",
              border: "1px solid #CBD5E1",
              borderRadius: "8px",
              padding: "14px 16px",
              gap: "6px",
            }}
          >
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#0F766E" }}>
              3. Điều cần luyện thêm
            </div>
            <div style={{ fontSize: "15px", lineHeight: 1.5, color: "#1E293B" }}>
              {content.areasToPractice}
            </div>
          </div>
        </div>

        {/* Vocabulary + Signature Quote */}
        <div style={{ display: "flex", gap: "18px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              border: "1px solid #CBD5E1",
              borderRadius: "8px",
              padding: "14px 16px",
              gap: "8px",
            }}
          >
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#0F172A" }}>
              4. Từ vựng mới (English)
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {content.newVocabulary.slice(0, 14).map((word, idx) => (
                <div
                  key={`${word}-${idx}`}
                  style={{
                    backgroundColor: "#F1F5F9",
                    border: "1px solid #CBD5E1",
                    borderRadius: "6px",
                    padding: "4px 10px",
                    fontSize: "14px",
                    color: "#0F172A",
                  }}
                >
                  {word}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#F0FDFA",
              border: "1px solid #99F6E4",
              borderRadius: "8px",
              padding: "14px 16px",
              gap: "6px",
            }}
          >
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#0F766E" }}>
              5. Một câu tiêu biểu của em
            </div>
            <div
              style={{
                fontSize: "16px",
                fontWeight: 700,
                lineHeight: 1.5,
                color: "#0F172A",
              }}
            >
              {content.studentQuote}
            </div>
          </div>
        </div>

        {/* Parent tips + Next 2 weeks */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              border: "1px solid #CBD5E1",
              borderRadius: "8px",
              padding: "14px 16px",
              gap: "6px",
            }}
          >
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#0F172A" }}>
              6. Gợi ý đồng hành cho phụ huynh ở nhà
            </div>
            <div style={{ fontSize: "15px", lineHeight: 1.5, color: "#1E293B" }}>
              {content.parentHomeTips}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              border: "1px solid #CBD5E1",
              borderRadius: "8px",
              padding: "14px 16px",
              gap: "6px",
            }}
          >
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#0F172A" }}>
              7. Kế hoạch 2 tuần tới
            </div>
            <div style={{ fontSize: "15px", lineHeight: 1.5, color: "#1E293B" }}>
              {content.nextTwoWeeksPlan}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          borderTop: "1px solid #E2E8F0",
          paddingTop: "10px",
          fontSize: "13px",
          color: "#64748B",
        }}
      >
        <div>Báo cáo học tập 1-1 · Gửi phụ huynh định kỳ 2 tuần</div>
        <div>Khổ A4 · Tài liệu lưu hành nội bộ</div>
      </div>
    </div>
  );
}
