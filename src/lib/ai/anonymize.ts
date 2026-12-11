function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function anonymizeStudentText(
  text: string,
  fullName: string,
  studentCode: string
): string {
  if (!text) return text;
  const cleanedFullName = fullName.replace(/\([^)]*\)/g, "").trim();
  const candidates = new Set<string>();

  if (fullName.trim().length >= 2) {
    candidates.add(fullName.trim());
  }
  if (cleanedFullName.length >= 2) {
    candidates.add(cleanedFullName);
  }

  // Also replace multi-character name parts (e.g. "Minh", "Anh") without matching short English articles
  for (const part of cleanedFullName.split(/\s+/)) {
    const trimmed = part.trim();
    const hasDiacritics = /[^\u0000-\u007f]/.test(trimmed);
    if (trimmed.length >= 3 || (hasDiacritics && trimmed.length >= 2)) {
      candidates.add(trimmed);
    }
  }

  let output = text;
  const ordered = Array.from(candidates).sort((a, b) => b.length - a.length);
  for (const token of ordered) {
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(token)}(?![\\p{L}\\p{N}])`,
      "giu"
    );
    output = output.replace(pattern, studentCode);
  }

  return output;
}
