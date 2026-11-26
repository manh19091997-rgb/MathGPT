import ChatWindow from "@/components/chat/ChatWindow";
import Header from "@/components/layout/Header";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <Header />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6">
        <ChatWindow />
      </main>
    </div>
  );
}
