"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { detectExamSkillSections } from "@/lib/ai/exam-splitter";
import { extractPdfPages, getPdfPageCount } from "@/lib/pdf/split-pdf";
import {
  EXAM_SKILL_SHORT_CODES,
  createExamSchema,
  requestExamUploadUrlSchema,
  type ExamFourSkill,
} from "@/lib/schemas/exam";
import { requireOwnerForAction } from "@/lib/supabase/auth";

function sanitizeExamFileName(fileName: string): string {
  const normalized = fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized.length > 0 ? normalized.slice(0, 100) : "exam-file";
}

export async function requestExamUploadUrlAction(rawInput: unknown): Promise<{
  ok: boolean;
  path?: string;
  token?: string;
  signedUrl?: string;
  error?: string;
}> {
  try {
    const parsed = requestExamUploadUrlSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Tệp đề thi không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const safeName = sanitizeExamFileName(parsed.data.fileName);
    const objectPath = `${userId}/exams/${crypto.randomUUID()}-${safeName}`;

    const { data, error } = await supabase.storage
      .from("tutor-files")
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return {
        ok: false,
        error: `Không tạo được link upload đề thi: ${error?.message ?? ""}`,
      };
    }

    return {
      ok: true,
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xin quyền upload đề thi.",
    };
  }
}

/**
 * Tải đề vào kho:
 * - Nếu là PDF: tự động gửi AI nhận diện các kỹ năng có trong đề (Reading, Listening, Speaking, Writing)
 *   cùng mức CEFR, tách thành các file PDF riêng biệt qua pdf-lib và lưu vào từng kỹ năng tương ứng.
 *   Kỹ năng nào AI không phát hiện sẽ không tạo file.
 * - Nếu là ảnh: AI phân loại đúng kỹ năng và CEFR rồi lưu 1 file.
 * - Nếu là audio: lưu thủ công theo kỹ năng/CEFR chọn (tuyệt đối không gửi AI).
 */
export async function createExamAction(rawInput: unknown): Promise<{
  ok: boolean;
  createdCount?: number;
  createdSkills?: ExamFourSkill[];
  aiWarning?: string;
  error?: string;
}> {
  try {
    const parsed = createExamSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Thông tin đề thi không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    if (!input.storagePath.startsWith(`${userId}/exams/`)) {
      return { ok: false, error: "Đường dẫn Storage đề thi không hợp lệ." };
    }

    if (input.fileType === "audio") {
      const audioSkill: ExamFourSkill = EXAM_SKILL_SHORT_CODES[input.skill as ExamFourSkill]
        ? (input.skill as ExamFourSkill)
        : "Listening";

      const { error } = await supabase.from("exams").insert({
        owner_id: userId,
        title: input.title,
        file_type: "audio",
        storage_path: input.storagePath,
        file_name: input.fileName,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes,
        exam_type: input.examType,
        skill: audioSkill,
        cefr_level: input.cefrLevel || "B1",
        notes: input.notes || null,
        label_status: "approved",
      });

      if (error) {
        return { ok: false, error: `Không lưu được file audio: ${error.message}` };
      }

      revalidatePath("/exams");
      return { ok: true, createdCount: 1, createdSkills: [audioSkill] };
    }

    // Download PDF or image bytes from private Storage for AI skill detection + PDF splitting
    const { data: blob, error: dlErr } = await supabase.storage
      .from("tutor-files")
      .download(input.storagePath);

    if (dlErr || !blob) {
      return {
        ok: false,
        error: `Không đọc được tệp vừa tải lên: ${dlErr?.message ?? ""}`,
      };
    }

    const fileBytes = new Uint8Array(await blob.arrayBuffer());
    let totalPages = 1;
    if (input.fileType === "pdf") {
      try {
        totalPages = Math.max(1, await getPdfPageCount(fileBytes));
      } catch {
        totalPages = 1;
      }
    }

    try {
      const splitResult = await detectExamSkillSections({
        fileBytes,
        mimeType: input.mimeType,
        fileName: input.fileName,
        title: input.title,
        totalPages,
      });

      if (splitResult.sections.length === 0) {
        const fallbackSkill: ExamFourSkill = "Reading";
        await supabase.from("exams").insert({
          owner_id: userId,
          title: input.title,
          file_type: input.fileType,
          storage_path: input.storagePath,
          file_name: input.fileName,
          mime_type: input.mimeType,
          file_size_bytes: input.fileSizeBytes,
          exam_type: input.examType,
          skill: fallbackSkill,
          cefr_level: splitResult.overallCefr || input.cefrLevel || "B1",
          notes: input.notes || null,
          label_status: "approved",
        });

        revalidatePath("/exams");
        return {
          ok: true,
          createdCount: 1,
          createdSkills: [fallbackSkill],
          aiWarning:
            "AI không phát hiện rõ R/L/S/W riêng biệt nên đã lưu nguyên file vào Reading (R).",
        };
      }

      const safeBase = sanitizeExamFileName(input.title.replace(/\.[^.]+$/, ""));
      const rowsToInsert: Array<Record<string, unknown>> = [];
      const createdSkills: ExamFourSkill[] = [];
      let allSectionsHaveOwnSplitFile = input.fileType === "pdf";

      for (const section of splitResult.sections) {
        const shortCode = EXAM_SKILL_SHORT_CODES[section.skill];
        const sectionTitle = `${input.title} (${shortCode} - ${section.skill})`;
        let sectionStoragePath = input.storagePath;
        let sectionFileName = input.fileName;
        let sectionSize = input.fileSizeBytes;
        let hasSplitFile = false;

        if (input.fileType === "pdf") {
          try {
            const splitBytes = await extractPdfPages(fileBytes, section.pageNumbers);
            if (splitBytes && splitBytes.byteLength > 0) {
              const splitName = `${safeBase}-${shortCode}.pdf`;
              const splitPath = `${userId}/exams/${crypto.randomUUID()}-${splitName}`;
              const { error: upErr } = await supabase.storage
                .from("tutor-files")
                .upload(splitPath, splitBytes, {
                  contentType: "application/pdf",
                  upsert: false,
                });

              if (!upErr) {
                sectionStoragePath = splitPath;
                sectionFileName = splitName;
                sectionSize = splitBytes.byteLength;
                hasSplitFile = true;
              }
            }
          } catch {
            hasSplitFile = false;
          }
        }

        if (!hasSplitFile) {
          allSectionsHaveOwnSplitFile = false;
        }

        createdSkills.push(section.skill);
        rowsToInsert.push({
          owner_id: userId,
          title: sectionTitle,
          file_type: input.fileType,
          storage_path: sectionStoragePath,
          file_name: sectionFileName,
          mime_type: input.mimeType,
          file_size_bytes: sectionSize,
          exam_type: input.examType,
          skill: section.skill,
          cefr_level: section.cefrLevel,
          notes: section.summaryVi || input.notes || null,
          label_status: "approved",
        });
      }

      const { error: insertErr } = await supabase
        .from("exams")
        .insert(rowsToInsert);

      if (insertErr) {
        return {
          ok: false,
          error: `Không lưu được các file đề theo kỹ năng: ${insertErr.message}`,
        };
      }

      // Clean up temporary unsplit PDF when every detected skill got its own split PDF
      if (allSectionsHaveOwnSplitFile) {
        await supabase.storage.from("tutor-files").remove([input.storagePath]);
      }

      revalidatePath("/exams");
      return {
        ok: true,
        createdCount: createdSkills.length,
        createdSkills,
      };
    } catch (aiErr) {
      const msg = aiErr instanceof Error ? aiErr.message : "Lỗi gọi Gemini AI.";
      const fallbackSkill: ExamFourSkill =
        EXAM_SKILL_SHORT_CODES[input.skill as ExamFourSkill]
          ? (input.skill as ExamFourSkill)
          : "Reading";

      await supabase.from("exams").insert({
        owner_id: userId,
        title: input.title,
        file_type: input.fileType,
        storage_path: input.storagePath,
        file_name: input.fileName,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes,
        exam_type: input.examType,
        skill: fallbackSkill,
        cefr_level: input.cefrLevel || "B1",
        notes: input.notes || null,
        label_status: "draft",
      });

      revalidatePath("/exams");
      return {
        ok: true,
        createdCount: 1,
        createdSkills: [fallbackSkill],
        aiWarning: `Đề đã lưu vào ${fallbackSkill}, nhưng AI chưa tự động tách kỹ năng được: ${msg}`,
      };
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tải đề vào kho.",
    };
  }
}

export async function getExamSignedUrlAction(
  examId: string
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const { data: exam } = await supabase
      .from("exams")
      .select("storage_path")
      .eq("id", examId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!exam?.storage_path) {
      return { ok: false, error: "Không tìm thấy tệp đề thi." };
    }

    const { data, error } = await supabase.storage
      .from("tutor-files")
      .createSignedUrl(exam.storage_path, 300);

    if (error || !data?.signedUrl) {
      return {
        ok: false,
        error: `Không tạo được link xem đề thi: ${error?.message ?? ""}`,
      };
    }

    return { ok: true, url: data.signedUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi mở tệp đề thi.",
    };
  }
}

export async function deleteExamAction(
  examId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const { data: exam } = await supabase
      .from("exams")
      .select("id, storage_path")
      .eq("id", examId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!exam) {
      return { ok: false, error: "Không tìm thấy đề thi." };
    }

    const { count } = await supabase
      .from("exams")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", userId)
      .eq("storage_path", exam.storage_path)
      .neq("id", exam.id);

    if ((count ?? 0) === 0) {
      await supabase.storage.from("tutor-files").remove([exam.storage_path]);
    }

    const { error } = await supabase
      .from("exams")
      .delete()
      .eq("id", exam.id)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được đề thi: ${error.message}` };
    }

    revalidatePath("/exams");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa đề thi.",
    };
  }
}
