import { PDFDocument } from "pdf-lib";

/**
 * Đếm tổng số trang của một file PDF (dùng ở Server Action Node.js).
 */
export async function getPdfPageCount(pdfBytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

/**
 * Tách một tập hợp trang (đánh số từ 1: 1..N) từ file PDF gốc thành 1 file PDF mới.
 * Trả về null nếu danh sách trang rỗng hoặc không hợp lệ.
 */
export async function extractPdfPages(
  pdfBytes: Uint8Array,
  oneBasedPages: number[]
): Promise<Uint8Array | null> {
  if (oneBasedPages.length === 0) return null;

  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  if (totalPages === 0) return null;

  const validZeroBased = Array.from(
    new Set(
      oneBasedPages
        .filter((p) => Number.isInteger(p) && p >= 1 && p <= totalPages)
        .map((p) => p - 1)
    )
  ).sort((a, b) => a - b);

  if (validZeroBased.length === 0) return null;

  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(srcDoc, validZeroBased);
  for (const page of copied) {
    outDoc.addPage(page);
  }

  return await outDoc.save();
}
