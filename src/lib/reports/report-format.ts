export interface SkillBulletGroup {
  heading: string | null;
  bullets: string[];
}

const HEADING_PATTERN =
  /^(?:Nghe\s*\(Listening\)|Nói\s*\(Speaking\)|Đọc\s*\(Reading\)|Viết\s*\(Writing\)|Nghe|Nói|Đọc|Viết|Listening|Speaking|Reading|Writing)\s*:?\s*$/i;

function cleanReportLine(raw: string): string {
  return raw
    .replace(/^\s*\[(?:ESL|B1_PRELIM|AEAS)\]\s*/gi, "")
    .replace(/\s*\[(?:ESL|B1_PRELIM|AEAS)\]\s*/gi, " ")
    .replace(/\bAEAS\b/gi, "B1 Preliminary")
    .replace(/\bB1_PRELIM\b/gi, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSkillHeading(raw: string): string {
  const cleaned = raw.replace(/:\s*$/, "").trim().toLowerCase();
  if (cleaned.startsWith("nghe") || cleaned.startsWith("listening")) {
    return "Nghe (Listening)";
  }
  if (cleaned.startsWith("nói") || cleaned.startsWith("speaking")) {
    return "Nói (Speaking)";
  }
  if (cleaned.startsWith("đọc") || cleaned.startsWith("reading")) {
    return "Đọc (Reading)";
  }
  if (cleaned.startsWith("viết") || cleaned.startsWith("writing")) {
    return "Viết (Writing)";
  }
  return raw.replace(/:\s*$/, "").trim();
}

/**
 * Tách nội dung dạng text thành các nhóm tiêu đề 4 kỹ năng + bullet ngắn gọn
 * để render nhất quán trên PDF (@react-pdf/renderer) và PNG (Satori).
 */
export function parseSkillBulletSections(rawText: string): SkillBulletGroup[] {
  const lines = (rawText ?? "")
    .split(/\r?\n/)
    .map((line) => cleanReportLine(line))
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return [];
  }

  const groups: SkillBulletGroup[] = [];
  let current: SkillBulletGroup | null = null;

  for (const line of lines) {
    if (HEADING_PATTERN.test(line)) {
      current = {
        heading: normalizeSkillHeading(line),
        bullets: [],
      };
      groups.push(current);
      continue;
    }

    // Inline heading like "Nghe (Listening): ..."
    const inlineMatch =
      /^(Nghe\s*\(Listening\)|Nói\s*\(Speaking\)|Đọc\s*\(Reading\)|Viết\s*\(Writing\)|Nghe|Nói|Đọc|Viết|Listening|Speaking|Reading|Writing)\s*:\s*(.+)$/i.exec(
        line
      );
    if (inlineMatch?.[1] && inlineMatch[2]) {
      const normalized = normalizeSkillHeading(inlineMatch[1]);
      const bulletBody = inlineMatch[2].replace(/^[•\-*]\s*/, "").trim();
      const existing = groups.find((g) => g.heading === normalized);
      if (existing) {
        if (bulletBody) existing.bullets.push(bulletBody);
        current = existing;
      } else {
        current = {
          heading: normalized,
          bullets: bulletBody ? [bulletBody] : [],
        };
        groups.push(current);
      }
      continue;
    }

    const bulletBody = line.replace(/^[•\-*]\s*/, "").trim();
    if (!bulletBody) continue;
    if (!current) {
      current = { heading: null, bullets: [] };
      groups.push(current);
    }
    current.bullets.push(bulletBody);
  }

  return groups.filter((g) => g.heading !== null || g.bullets.length > 0);
}
