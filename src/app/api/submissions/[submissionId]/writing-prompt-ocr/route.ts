import type { NextRequest } from "next/server";
import { extractWritingPromptFromFile } from "@/lib/ai/submission-analyzer";
import { requireOwnerForAction } from "@/lib/supabase/auth";

const MAX_PROMPT_FILE_BYTES = 15 * 1024 * 1024;

function isSupportedPromptMime(mimeType: string): boolean {
  return mimeType.startsWith("image/") || mimeType === "application/pdf";
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ submissionId: string }> }
) {
  let owner: Awaited<ReturnType<typeof requireOwnerForAction>>;
  try {
    owner = await requireOwnerForAction();
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Chưa đăng nhập tài khoản hợp lệ.";
    return Response.json({ error: msg }, { status: 401 });
  }

  try {
    const { submissionId } = await context.params;
    const { supabase, userId } = owner;

    const { data: submission, error: subErr } = await supabase
      .from("submissions")
      .select("id, section_kind")
      .eq("id", submissionId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (subErr || !submission) {
      return Response.json(
        { error: "Không tìm thấy bài làm Writing." },
        { status: 404 }
      );
    }

    const formData = await request.formData();
    const rawFile = formData.get("file");
    if (!(rawFile instanceof File)) {
      return Response.json(
        { error: "Vui lòng chọn tệp ảnh hoặc PDF chứa đề bài Writing." },
        { status: 400 }
      );
    }

    const mimeType = rawFile.type || "";
    if (!isSupportedPromptMime(mimeType)) {
      return Response.json(
        {
          error:
            "Chỉ hỗ trợ tệp ảnh (JPG, PNG, WEBP, HEIC...) hoặc PDF cho đề bài Writing.",
        },
        { status: 400 }
      );
    }

    if (rawFile.size <= 0 || rawFile.size > MAX_PROMPT_FILE_BYTES) {
      return Response.json(
        { error: "Dung lượng ảnh/PDF đề bài phải từ 1 byte đến tối đa 15 MB." },
        { status: 400 }
      );
    }

    const fileBytes = new Uint8Array(await rawFile.arrayBuffer());
    const { result, modelUsed } = await extractWritingPromptFromFile({
      fileBytes,
      mimeType,
      fileName: rawFile.name || "writing-prompt",
    });

    if (!result.taskPrompt.trim()) {
      return Response.json(
        {
          error:
            "Không đọc được nội dung đề bài từ tệp vừa tải lên. Hãy thử ảnh rõ nét hơn hoặc dán text trực tiếp.",
        },
        { status: 422 }
      );
    }

    return Response.json({
      ok: true,
      taskPrompt: result.taskPrompt,
      part: result.part,
      taskType: result.taskType,
      modelUsed,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Không thể đọc đề bài Writing từ ảnh/PDF.";
    return Response.json({ error: msg }, { status: 500 });
  }
}
