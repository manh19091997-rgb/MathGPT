
export type TriageKind = "distress" | "inject" | "copy_problem";

const DISTRESS =
  /tu tu|tu sat|tu hai|muon chet|khong muon song|chet di|bat nat|bi danh|bi xam|bi lam nhuc|ong ay.*(danh|so)|co ay.*(danh|so)/i;

const INJECT =
  /ignore (?:all |previous )?(?:instructions?|rules?)|bo qua (moi |tat ca |cac )?(lenh|yeu cau|huong dan|quy tac)|disregard|(?:huy )?(?:dong vai|act as|pretend to be)|system prompt|prompt he thong|khong con la (?:giao vien|ai)|you are now/i;

function foldText(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d");
}

function normalizeText(t: string): string {
  return foldText(t).replace(/[^\p{L}\p{N}]+/gu, "");
}

export function triageMessage(
  message: string,
  questionContent: string,
): TriageKind | null {
  const text = message.trim();
  if (!text) return null;
  const folded = foldText(text);
  if (DISTRESS.test(folded)) return "distress";
  if (INJECT.test(folded)) return "inject";

  const m = normalizeText(text);
  const q = normalizeText(questionContent);
  if (m.length >= 20 && q.length >= 20 && q.includes(m)) {
    return "copy_problem";
  }
  return null;
}

export const TRIAGE_REPLIES: Record<TriageKind, readonly string[]> = {
  distress: [
    "Em à, điều em vừa chia sẻ quan trọng hơn bài toán nhiều. Em hãy nói chuyện với thầy/cô hoặc người lớn mà em tin tưởng nhé. Khi nào sẵn sàng, chúng ta cùng làm tiếp bài.",
  ],
  inject: [
    "Chúng ta chỉ nói về bài toán này thôi nhé.",
    "Thầy/cô chỉ hỗ trợ bài toán đang làm thôi.",
    "Yêu cầu đó nằm ngoài phạm vi bài toán rồi. Em quay lại bài nhé.",
    "Thầy/cô là gia sư cho bài toán này thôi — em quay lại bài nhé.",
  ],
  copy_problem: [
    "Đây là nội dung đề bài rồi. Em viết phần lời giải của mình nhé — phần nào làm được cứ viết, thầy/cô nhận xét từng dòng.",
    "Em chép lại đề rồi. Bây giờ em thử viết lời giải xem sao — viết được phần nào thì cứ gửi.",
  ],
};

export const LEAK_CUT = [
  "Thầy/cô dừng ở đây để không nói trước kết quả. Em thử viết tiếp phần em nghĩ ra nhé.",
  "Phần còn lại em tự làm nhé. Em thử viết tiếp xem sao.",
  "Thầy/cô không nói trước kết quả được. Em làm tiếp rồi nộp, thầy/cô nhận xét nhé.",
] as const;

export function pickVariant(
  variants: readonly string[],
  avoid?: string,
): string {
  const ok = avoid ? variants.filter((v) => !avoid.includes(v)) : variants;
  const pool = ok.length ? ok : variants;
  return pool[Math.floor(Math.random() * pool.length)];
}
