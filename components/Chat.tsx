"use client";

import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const SUGGESTIONS = [
  { ar: "اشرح لي الذكاء الاصطناعي ببساطة", en: "Explain AI simply" },
  { ar: "اكتب خطة عمل لمشروع صغير", en: "Draft a small project plan" },
  { ar: "ساعدني في كتابة دالة بايثون", en: "Help me write a Python function" },
  { ar: "ترجم هذه الجملة إلى الإنجليزية", en: "Translate a sentence to English" },
];

function messageText(message: UIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

/** Decide text direction from the message content (Arabic vs. Latin). */
function directionOf(text: string): "rtl" | "ltr" {
  const arabic = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return arabic >= latin ? "rtl" : "ltr";
}

export default function Chat() {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { messages, sendMessage, setMessages, status, error, stop } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const isBusy = status === "submitted" || status === "streaming";

  // Auto-scroll to the newest message
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  // Auto-grow the textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    sendMessage({ text: trimmed });
    setInput("");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    submit(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit(input);
    }
  }

  return (
    <div className="flex h-dvh flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-white/10 bg-zinc-950/80 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-cyan-400 text-sm font-bold text-white">
            AI
          </span>
          <h1 className="text-base font-semibold">مساعدي الذكي</h1>
        </div>
        <button
          onClick={() => setMessages([])}
          disabled={messages.length === 0 || isBusy}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-zinc-300 transition hover:bg-white/5 disabled:opacity-40"
        >
          محادثة جديدة
        </button>
      </header>

      {/* Messages */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
          {messages.length === 0 && (
            <div className="mt-16 flex flex-col items-center gap-6 text-center">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">
                كيف أستطيع مساعدتك اليوم؟
              </h2>
              <p className="text-zinc-400">How can I help you today?</p>
              <div className="grid w-full gap-3 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.en}
                    onClick={() => submit(s.ar)}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-start transition hover:border-violet-400/40 hover:bg-white/[0.06]"
                  >
                    <div className="text-sm text-zinc-100">{s.ar}</div>
                    <div className="mt-1 text-xs text-zinc-500">{s.en}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => {
            const text = messageText(m);
            const isUser = m.role === "user";
            return (
              <div key={m.id} className={`flex justify-start gap-3`}>
                <div
                  className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    isUser ? "bg-zinc-700 text-zinc-200" : "bg-gradient-to-br from-violet-500 to-cyan-400 text-white"
                  }`}
                >
                  {isUser ? "أنت" : "AI"}
                </div>
                <div
                  dir={directionOf(text)}
                  className={`min-w-0 flex-1 rounded-2xl px-4 py-3 leading-7 ${
                    isUser ? "bg-white/[0.06]" : "bg-transparent"
                  }`}
                >
                  <div className="prose prose-invert max-w-none prose-pre:bg-zinc-900 prose-pre:border prose-pre:border-white/10">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
                  </div>
                </div>
              </div>
            );
          })}

          {status === "submitted" && (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <span className="size-2 animate-pulse rounded-full bg-violet-400" />
              يفكر...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              حدث خطأ: {error.message}
            </div>
          )}
        </div>
      </main>

      {/* Input */}
      <footer className="border-t border-white/10 bg-zinc-950 px-4 py-4">
        <form onSubmit={onSubmit} className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="اكتب رسالتك... (Enter للإرسال، Shift+Enter لسطر جديد)"
            className="max-h-[200px] flex-1 resize-none rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
          />
          {isBusy ? (
            <button
              type="button"
              onClick={() => stop()}
              className="h-12 rounded-2xl bg-zinc-700 px-5 text-sm font-medium hover:bg-zinc-600"
            >
              إيقاف
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="h-12 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              إرسال
            </button>
          )}
        </form>
      </footer>
    </div>
  );
}
