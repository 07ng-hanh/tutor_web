import type { SupabaseClient } from "@supabase/supabase-js";
import { SESSION_NOTE_MAX_CHARS } from "@/lib/schemas/note-submission";

/**
 * Ghi một dòng vào ghi chú chung duy nhất của buổi học (1 buổi = 1 ghi chú).
 * - Nếu có `replaceTag` và đã có dòng bắt đầu bằng tag đó → thay dòng cũ.
 * - Ngược lại → nối dòng mới vào cuối ghi chú (tạo ghi chú nếu chưa có).
 */
export async function writeLineToSessionNote(
  supabase: SupabaseClient,
  {
    userId,
    sessionId,
    studentId,
    line,
    replaceTag,
  }: {
    userId: string;
    sessionId: string;
    studentId: string;
    line: string;
    replaceTag?: string;
  }
): Promise<{ ok: boolean; noteId?: string; error?: string }> {
  const { data: existing, error: readErr } = await supabase
    .from("notes")
    .select("id, content")
    .eq("session_id", sessionId)
    .eq("owner_id", userId)
    .maybeSingle();

  if (readErr) {
    return { ok: false, error: `Không đọc được ghi chú buổi học: ${readErr.message}` };
  }

  if (!existing) {
    const { data: created, error } = await supabase
      .from("notes")
      .insert({
        owner_id: userId,
        session_id: sessionId,
        student_id: studentId,
        subject_id: null,
        category: "general",
        content: line,
      })
      .select("id")
      .single();
    if (error || !created) {
      return { ok: false, error: `Không tạo được ghi chú buổi học: ${error?.message ?? ""}` };
    }
    return { ok: true, noteId: created.id };
  }

  const currentContent = typeof existing.content === "string" ? existing.content : "";
  const lines = currentContent.split("\n");
  const replaceIdx = replaceTag
    ? lines.findIndex((l) => l.trimStart().startsWith(replaceTag))
    : -1;

  let nextContent: string;
  if (replaceIdx >= 0) {
    lines[replaceIdx] = line;
    nextContent = lines.join("\n");
  } else {
    const trimmed = currentContent.trimEnd();
    nextContent = trimmed.length > 0 ? `${trimmed}\n${line}` : line;
  }

  if (nextContent.length > SESSION_NOTE_MAX_CHARS) {
    return {
      ok: false,
      error: "Ghi chú buổi học đã quá 30.000 ký tự. Hãy rút gọn ghi chú trước khi thêm.",
    };
  }

  const { error } = await supabase
    .from("notes")
    .update({ content: nextContent, subject_id: null, category: "general" })
    .eq("id", existing.id)
    .eq("owner_id", userId);

  if (error) {
    return { ok: false, error: `Không cập nhật được ghi chú buổi học: ${error.message}` };
  }
  return { ok: true, noteId: existing.id };
}
