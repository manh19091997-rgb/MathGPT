import type { ChatMessage } from "@/types/chat";

interface MessageListProps {
  /** Danh sách tin nhắn trong phiên hiện tại. */
  messages: ChatMessage[];
}

/**
 * Hiển thị danh sách tin nhắn của phiên hội thoại hiện tại.
 * Tin nhắn chỉ nằm trong bộ nhớ tạm của trình duyệt (không lưu lâu dài).
 */
export default function MessageList({ messages }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
        <div className="rounded-2xl bg-blue-50 px-6 py-4 text-blue-800">
          <p className="font-semibold">👋 Chào em đến với MathGPT!</p>
          <p className="mt-1 text-sm">
            Em hãy nhập bài toán cần giúp vào ô bên dưới nhé.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
      {messages.map((message) => {
        if (message.role === "system") {
          return (
            <div
              key={message.id}
              className="mx-auto max-w-md rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-center text-xs text-blue-700"
            >
              {message.content}
            </div>
          );
        }

        const isUser = message.role === "user";
        return (
          <div
            key={message.id}
            className={`flex ${isUser ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                isUser
                  ? "bg-blue-600 text-white"
                  : "border border-blue-100 bg-white text-blue-950"
              }`}
            >
              {message.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}
