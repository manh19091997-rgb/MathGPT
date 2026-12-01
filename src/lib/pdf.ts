import "server-only";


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
