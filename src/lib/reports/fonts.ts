import fs from "node:fs/promises";
import path from "node:path";

let cachedFontsPromise: Promise<{
  regular: ArrayBuffer;
  bold: ArrayBuffer;
}> | null = null;

export function getBeVietnamProFontPaths(): {
  regularPath: string;
  boldPath: string;
} {
  return {
    regularPath: path.join(
      process.cwd(),
      "public",
      "fonts",
      "BeVietnamPro-Regular.ttf"
    ),
    boldPath: path.join(
      process.cwd(),
      "public",
      "fonts",
      "BeVietnamPro-Bold.ttf"
    ),
  };
}

export async function loadBeVietnamProBuffers(): Promise<{
  regular: ArrayBuffer;
  bold: ArrayBuffer;
}> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = (async () => {
      const [regBuf, boldBuf] = await Promise.all([
        fs.readFile(
          path.join(
            process.cwd(),
            "public",
            "fonts",
            "BeVietnamPro-Regular.ttf"
          )
        ),
        fs.readFile(
          path.join(process.cwd(), "public", "fonts", "BeVietnamPro-Bold.ttf")
        ),
      ]);
      const regular = regBuf.buffer.slice(
        regBuf.byteOffset,
        regBuf.byteOffset + regBuf.byteLength
      );
      const bold = boldBuf.buffer.slice(
        boldBuf.byteOffset,
        boldBuf.byteOffset + boldBuf.byteLength
      );
      return { regular, bold };
    })();
  }
  return cachedFontsPromise;
}
