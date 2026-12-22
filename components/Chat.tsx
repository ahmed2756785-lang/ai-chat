"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useChat } from "@ai-sdk/react";
import { type UIMessage } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Logo from "./Logo";
import ImageStudio from "./ImageStudio";
import VideoStudio from "./VideoStudio";
import { MODELS, useSettings } from "../lib/settings";

type Tab = "chat" | "image" | "video";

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

function directionOf(text: string): "rtl" | "ltr" {
  const arabic = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return arabic >= latin ? "rtl" : "ltr";
}

function speak(text: string, lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text.slice(0, 2000));
  utter.lang = lang;
  window.speechSynthesis.speak(utter);
}

/** Speech-to-text using the browser's built-in recognition (free). */
function useVoiceInput(lang: string, onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<any>(null);

  function toggle() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as any;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      alert(lang.startsWith("ar") ? "المتصفح لا يدعم التعرف على الصوت" : "Speech recognition is not supported in this browser");
      return;
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e: any) => onText(e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  return { listening, toggle };
}

export default function Chat() {
  const { settings, update } = useSettings();
  const ar = settings.lang === "ar";
  const t = (a: string, e: string) => (ar ? a : e);
  const speechLang = ar ? "ar-SA" : "en-US";

  const [tab, setTab] = useState<Tab>("chat");
  const [showSettings, setShowSettings] = useState(false);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const spokenIdRef = useRef<string | null>(null);

  const { messages, sendMessage, setMessages, status, error, stop } = useChat();
  const isBusy = status === "submitted" || status === "streaming";

  const voice = useVoiceInput(speechLang, (text) =>
    setInput((prev) => (prev ? `${prev} ${text}` : text)),
  );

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

  // Read the newest reply aloud when it finishes (if enabled)
  useEffect(() => {
    if (!settings.voiceReply || status !== "ready") return;
    const last = [...messages].reverse().find((m) => m.role === "assistant");
    if (!last || last.id === spokenIdRef.current) return;
    spokenIdRef.current = last.id;
    speak(messageText(last), speechLang);
  }, [status, messages, settings.voiceReply, speechLang]);

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    sendMessage(
      { text: trimmed },
      { body: { model: settings.model, systemPrompt: settings.systemPrompt } },
    );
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

  const tabs: { id: Tab; label: string }[] = [
    { id: "chat", label: t("محادثة", "Chat") },
    { id: "image", label: t("صور", "Images") },
    { id: "video", label: t("فيديو", "Video") },
  ];

  return (
    <div className="flex h-dvh flex-col">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-zinc-950/80 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <Logo size={32} />
          <h1 className="text-base font-semibold">{t("مساعدي الذكي", "AI Assistant")}</h1>
        </div>

        <nav className="hidden gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 sm:flex">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              onClick={() => setTab(tb.id)}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                tab === tb.id ? "bg-white/10 text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tb.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {tab === "chat" && (
            <button
              onClick={() => setMessages([])}
              disabled={messages.length === 0 || isBusy}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-zinc-300 transition hover:bg-white/5 disabled:opacity-40"
            >
              {t("جديدة", "New")}
            </button>
          )}
          <button
            onClick={() => setShowSettings(true)}
            aria-label={t("الإعدادات", "Settings")}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-zinc-300 transition hover:bg-white/5"
          >
            ⚙
          </button>
        </div>
      </header>

      {/* Mobile tabs */}
      <nav className="flex gap-1 border-b border-white/10 p-2 sm:hidden">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            onClick={() => setTab(tb.id)}
            className={`flex-1 rounded-lg py-1.5 text-sm ${
              tab === tb.id ? "bg-white/10 text-white" : "text-zinc-400"
            }`}
          >
            {tb.label}
          </button>
        ))}
      </nav>

      {tab === "image" && (
        <main className="flex-1 overflow-y-auto">
          <ImageStudio ar={ar} />
        </main>
      )}

      {tab === "video" && (
        <main className="flex-1 overflow-y-auto">
          <VideoStudio ar={ar} />
        </main>
      )}

      {tab === "chat" && (
        <>
          <main ref={scrollRef} className="flex-1 overflow-y-auto">
            <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
              {messages.length === 0 && (
                <div className="mt-16 flex flex-col items-center gap-6 text-center">
                  <Logo size={64} />
                  <h2 className="bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-3xl font-bold text-transparent">
                    {t("كيف أستطيع مساعدتك اليوم؟", "How can I help you today?")}
                  </h2>
                  <div className="grid w-full gap-3 sm:grid-cols-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s.en}
                        onClick={() => submit(ar ? s.ar : s.en)}
                        className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-start transition hover:border-violet-400/40 hover:bg-white/[0.06]"
                      >
                        <div className="text-sm text-zinc-100">{ar ? s.ar : s.en}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => {
                const text = messageText(m);
                const isUser = m.role === "user";
                return (
                  <div key={m.id} className="flex gap-3">
                    <div
                      className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
                        isUser ? "bg-zinc-700 text-zinc-200" : "bg-gradient-to-br from-violet-500 to-cyan-400 text-white"
                      }`}
                    >
                      {isUser ? t("أنت", "You") : "AI"}
                    </div>
                    <div
                      dir={directionOf(text)}
                      className={`min-w-0 flex-1 rounded-2xl px-4 py-3 leading-7 ${
                        isUser ? "bg-white/[0.06]" : "bg-transparent"
                      }`}
                    >
                      <div className="prose prose-invert max-w-none prose-pre:border prose-pre:border-white/10 prose-pre:bg-zinc-900">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                );
              })}

              {status === "submitted" && (
                <div className="flex items-center gap-2 text-sm text-zinc-500">
                  <span className="size-2 animate-pulse rounded-full bg-violet-400" />
                  {t("يفكر...", "Thinking...")}
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                  {t("حدث خطأ: ", "Error: ")}
                  {error.message}
                </div>
              )}
            </div>
          </main>

          {/* Input */}
          <footer className="border-t border-white/10 bg-zinc-950 px-4 py-4">
            <form onSubmit={onSubmit} className="mx-auto flex max-w-3xl items-end gap-2">
              <button
                type="button"
                onClick={voice.toggle}
                aria-label={t("إدخال صوتي", "Voice input")}
                className={`h-12 shrink-0 rounded-2xl border px-4 transition ${
                  voice.listening
                    ? "border-red-400/60 bg-red-500/20 text-red-300"
                    : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
                }`}
              >
                🎤
              </button>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder={t(
                  "اكتب رسالتك... (Enter للإرسال، Shift+Enter لسطر جديد)",
                  "Type your message... (Enter to send, Shift+Enter for a new line)",
                )}
                className="max-h-[200px] flex-1 resize-none rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
              />
              {isBusy ? (
                <button
                  type="button"
                  onClick={() => stop()}
                  className="h-12 rounded-2xl bg-zinc-700 px-5 text-sm font-medium hover:bg-zinc-600"
                >
                  {t("إيقاف", "Stop")}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="h-12 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {t("إرسال", "Send")}
                </button>
              )}
            </form>
          </footer>
        </>
      )}

      {/* Settings modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setShowSettings(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-5 rounded-2xl border border-white/10 bg-zinc-900 p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t("الإعدادات", "Settings")}</h2>
              <button onClick={() => setShowSettings(false)} className="text-zinc-400 hover:text-white">
                ✕
              </button>
            </div>

            <label className="block space-y-2">
              <span className="text-sm text-zinc-300">{t("النموذج", "Model")}</span>
              <select
                value={settings.model}
                onChange={(e) => update({ model: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-zinc-800 px-3 py-2 text-zinc-100"
              >
                {MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-sm text-zinc-300">{t("لغة الواجهة", "Interface language")}</span>
              <select
                value={settings.lang}
                onChange={(e) => update({ lang: e.target.value as "ar" | "en" })}
                className="w-full rounded-xl border border-white/10 bg-zinc-800 px-3 py-2 text-zinc-100"
              >
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-sm text-zinc-300">{t("تعليمات مخصصة للمساعد", "Custom instructions")}</span>
              <textarea
                value={settings.systemPrompt}
                onChange={(e) => update({ systemPrompt: e.target.value })}
                rows={4}
                placeholder={t("مثال: أجب باختصار دائماً", "e.g. Always answer briefly")}
                className="w-full resize-none rounded-xl border border-white/10 bg-zinc-800 px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
              />
            </label>

            <label className="flex items-center justify-between">
              <span className="text-sm text-zinc-300">{t("قراءة الردود بصوت عالٍ", "Read replies aloud")}</span>
              <input
                type="checkbox"
                checked={settings.voiceReply}
                onChange={(e) => update({ voiceReply: e.target.checked })}
                className="size-5 accent-violet-500"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
