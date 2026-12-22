function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isCapitalizedOrUpper(token: string): boolean {
  if (!token) return false;
  const first = token[0] ?? "";
  return first === first.toUpperCase() && first !== first.toLowerCase();
}

const COMPOUND_SECOND_WORDS = new Set([
  "phố",
  "công",
  "viên",
  "phần",
  "tích",
  "lập",
  "thạo",
  "ngữ",
  "quả",
  "thử",
  "hình",
  "lợi",
  "đáp",
  "học",
  "văn",
  "nhân",
  "thật",
  "tâm",
  "tính",
  "bình",
  "đồng",
  "độ",
  "tài",
  "đoạn",
  "câu",
  "bài",
]);

export function anonymizeStudentText(
  text: string,
  fullName: string,
  studentCode: string
): string {
  if (!text) return text;
  const cleanedFullName = fullName.replace(/\([^)]*\)/g, "").trim();

  // Layer 1: Full name and consecutive multi-word phrases (>= 2 words), case-insensitive
  const phraseCandidates = new Set<string>();
  if (fullName.trim().length >= 2) {
    phraseCandidates.add(fullName.trim());
  }
  if (cleanedFullName.length >= 2) {
    phraseCandidates.add(cleanedFullName);
  }

  const parts = cleanedFullName
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (parts.length >= 2) {
    for (let len = parts.length; len >= 2; len -= 1) {
      for (let i = 0; i <= parts.length - len; i += 1) {
        const slice = parts.slice(i, i + len).join(" ");
        if (slice.length >= 3) {
          phraseCandidates.add(slice);
        }
      }
    }
  }

  let output = text;
  const orderedPhrases = Array.from(phraseCandidates).sort(
    (a, b) => b.length - a.length
  );
  for (const phrase of orderedPhrases) {
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(phrase)}(?![\\p{L}\\p{N}])`,
      "giu"
    );
    output = output.replace(pattern, studentCode);
  }

  // Layer 2: Single name tokens — ONLY match capitalized or ALL-CAPS forms,
  // and skip common Vietnamese compound words (e.g. "Thành phố", "Thành công").
  const singleTokenForms = new Set<string>();
  for (const part of parts) {
    const hasDiacritics = /[^\u0000-\u007f]/.test(part);
    if (part.length < 3 && !(hasDiacritics && part.length >= 2)) continue;
    if (!isCapitalizedOrUpper(part) && part.length < 3) continue;

    const titleCase =
      (part[0] ?? "").toUpperCase() + part.slice(1).toLowerCase();
    const upperCase = part.toUpperCase();
    singleTokenForms.add(titleCase);
    singleTokenForms.add(upperCase);
  }

  const orderedSingles = Array.from(singleTokenForms).sort(
    (a, b) => b.length - a.length
  );
  for (const token of orderedSingles) {
    // Only match case-sensitively so lowercase words like "thành", "phúc", "anh", "văn"
    // inside Vietnamese prose ("hiện tại hoàn thành", "thành phố", "hạnh phúc") are never replaced.
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(token)}(?![\\p{L}\\p{N}])`,
      "gu"
    );
    output = output.replace(pattern, (match, offset: number, source: string) => {
      const rest = source.slice(offset + match.length);
      const nextWordMatch = /^\s+([\p{L}]+)/u.exec(rest);
      const nextWord = nextWordMatch?.[1]?.toLowerCase();
      if (nextWord && COMPOUND_SECOND_WORDS.has(nextWord)) {
        return match;
      }
      return studentCode;
    });
  }

  return output;
}
