"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteStudentConfirmSchema } from "@/lib/schemas/note-submission";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export interface DeleteStudentResult {
  ok: boolean;
  error?: string;
}

async function listFolderFilesRecursive(
  supabase: SupabaseClient,
  bucket: string,
  prefix: string
): Promise<string[]> {
  const { data: items, error } = await supabase.storage
    .from(bucket)
    .list(prefix, { limit: 1000 });

  if (error || !items) return [];

  const paths: string[] = [];
  for (const item of items) {
    const fullPath = `${prefix}/${item.name}`;
    if (item.id === null) {
      const nested = await listFolderFilesRecursive(supabase, bucket, fullPath);
      paths.push(...nested);
    } else {
      paths.push(fullPath);
    }
  }
  return paths;
}

export async function deleteStudentAllDataAction(
  rawInput: unknown
): Promise<DeleteStudentResult> {
  try {
    const parsed = deleteStudentConfirmSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Dữ liệu xác nhận không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, confirmCode } = parsed.data;

    const [{ data: student, error: studentError }, { data: submissions }] =
      await Promise.all([
        supabase
          .from("students")
          .select("id, student_code")
          .eq("id", studentId)
          .eq("owner_id", userId)
          .maybeSingle(),
        supabase
          .from("submissions")
          .select("storage_path")
          .eq("student_id", studentId)
          .eq("owner_id", userId)
          .not("storage_path", "is", null),
      ]);

    if (studentError || !student) {
      return { ok: false, error: "Không tìm thấy học sinh cần xóa." };
    }

    if (confirmCode.trim().toLowerCase() !== student.student_code.toLowerCase()) {
      return {
        ok: false,
        error: `Mã xác nhận chưa khớp. Vui lòng nhập đúng "${student.student_code}".`,
      };
    }

    // Collect all storage objects from both folder listing and DB rows
    const folderPaths = await listFolderFilesRecursive(
      supabase,
      "tutor-files",
      `${userId}/${student.id}`
    );

    const dbPaths = (submissions ?? [])
      .map((s) => s.storage_path)
      .filter((p): p is string => Boolean(p));

    const uniquePaths = Array.from(new Set([...folderPaths, ...dbPaths]));
    if (uniquePaths.length > 0) {
      await supabase.storage.from("tutor-files").remove(uniquePaths);
    }

    const { error: deleteError } = await supabase
      .from("students")
      .delete()
      .eq("id", student.id)
      .eq("owner_id", userId);

    if (deleteError) {
      return {
        ok: false,
        error: `Không xóa được dữ liệu học sinh: ${deleteError.message}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${student.id}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi xóa toàn bộ dữ liệu học sinh.",
    };
  }
}
