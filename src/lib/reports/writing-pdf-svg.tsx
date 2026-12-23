import { Circle, Path, Polygon, Svg } from "@react-pdf/renderer";

/**
 * Mũi tên ngang hơi cong nhẹ nối từ mép bài viết của học sinh
 * sang thẻ chú thích của giáo viên ở lề phải.
 */
export function MarginConnectorArrow({ color }: { color: string }) {
  return (
    <Svg width={18} height={14} viewBox="0 0 18 14">
      <Circle cx={2.5} cy={7} r={1.8} fill={color} />
      <Path
        d="M4.2 7 C 7.5 7, 9.5 7, 13.5 7"
        stroke={color}
        strokeWidth={1.35}
        fill="none"
      />
      <Polygon points="12.5,3.8 17.5,7 12.5,10.2" fill={color} />
    </Svg>
  );
}

/**
 * Mũi tên ngang gọn đặt giữa phần trích sai (gạch ngang)
 * và phần sửa đúng tiếng Anh.
 */
export function InlineCorrectionArrow({ color }: { color: string }) {
  return (
    <Svg width={14} height={9} viewBox="0 0 14 9">
      <Path
        d="M0.8 4.5 L 10 4.5"
        stroke={color}
        strokeWidth={1.2}
        fill="none"
      />
      <Polygon points="9.2,1.7 13.4,4.5 9.2,7.3" fill={color} />
    </Svg>
  );
}

/**
 * Mũi tên cong nhỏ từ trên chỉ sang phải cho dải thẻ chú thích tràn
 * bên dưới một đoạn văn dài có nhiều lỗi.
 */
export function OverflowPointerIcon({ color }: { color: string }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 12 12">
      <Path
        d="M2.5 1.5 L 2.5 6.8 Q 2.5 8.5 4.2 8.5 L 8.5 8.5"
        stroke={color}
        strokeWidth={1.2}
        fill="none"
      />
      <Polygon points="7.7,6 11.2,8.5 7.7,11" fill={color} />
    </Svg>
  );
}

/**
 * Biểu tượng dấu tick tròn vector dùng thay cho ký tự Unicode ✓
 * (font BeVietnamPro không chứa glyph U+2713).
 */
export function CheckBadgeIcon({ color }: { color: string }) {
  return (
    <Svg width={10} height={10} viewBox="0 0 10 10">
      <Circle cx={5} cy={5} r={4.6} fill={color} />
      <Path
        d="M2.7 5.2 L 4.3 6.8 L 7.4 3.4"
        stroke="#FFFFFF"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}
