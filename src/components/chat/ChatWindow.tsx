"use client";

import { useState } from "react";

import MessageInput from "@/components/chat/MessageInput";
import MessageList from "@/components/chat/MessageList";
import GradeSelector from "@/components/ui/GradeSelector";
import ModeSelector from "@/components/ui/ModeSelector";
import {
  MAX_INPUT_LENGTH,
  MAX_MESSAGES_PER_SESSION,
} from "@/config/app";
import type { ChatMessage, Grade, TutorMode } from "@/types/chat";

/**
 * Cửa sổ hội thoại chính.
 * Giai đoạn 1: giao diện hoạt động thật (nhập, gửi, hiển thị, lịch sử
 * trong phiên hiện tại). Kết nối AI sẽ được bổ sung ở Giai đoạn 2 —
 * KHÔNG hiển thị câu trả lời giả.
 */
export default function ChatWindow() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [grade, setGrade] = useState<Grade>(6);
  const [mode, setMode] = useState<TutorMode>("detailed");

  const handleSend = () => {
    const text = input.trim();
    if (text.length === 0) return;

    if (text.length > MAX_INPUT_LENGTH) return;
    if (messages.length >= MAX_MESSAGES_PER_SESSION) return;

    const now = new Date().toISOString();
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      createdAt: now,
    };
    const noticeMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "system",
      content:
        "Giai đoạn 1: giao diện đã sẵn sàng. Kết nối AI (giải bài toán thật) sẽ hoạt động từ Giai đoạn 2.",
      createdAt: now,
    };

    setMessages((previous) => [...previous, userMessage, noticeMessage]);
    setInput("");
  };

  return (
    <section className="flex flex-1 flex-col overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-blue-100 bg-blue-50/60 px-4 py-3">
        <GradeSelector value={grade} onChange={setGrade} />
        <ModeSelector value={mode} onChange={setMode} />
      </div>

      <MessageList messages={messages} />

      <MessageInput value={input} onChange={setInput} onSend={handleSend} />
    </section>
  );
}
