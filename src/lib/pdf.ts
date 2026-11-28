import "server-only";

/**
 * Trích xuất văn bản từ file PDF (bản PDF đánh máy).
 * Ảnh chụp bài toán sẽ dùng AI thị giác thay vì module này.
 * Sử dụng pdf-parse v2 (class PDFParse).
 */

/** Lấy văn bản từ PDF — tối đa 8000 ký tự đầu. */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    const mod = (await import("pdf-parse")) as unknown as {
      PDFParse: new (options: { data: Buffer }) => {
        getText: () => Promise<{ text: string }>;
        destroy: () => Promise<void>;
      };
    };
    const parser = new mod.PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy().catch(() => undefined);
    return String(result?.text ?? "").trim().slice(0, 8000);
  } catch {
    return "";
  }
}
