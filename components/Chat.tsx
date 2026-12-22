"use client";

import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useSettings } from "../lib/useSettings";
import { t, type Key } from "../lib/i18n";
import { MESSAGES_KEY, type Lang } from "../lib/settings";
import SettingsPanel from "./SettingsPanel";

type Mode = "chat" | "image" | "video";

const MODES: { id: Mode; key: Key; icon: string }[] = [
  { id: "chat", key: "modeChat", icon: "💬" },
  { id: "image", key: "modeImage", icon: "🖼️" },
  { id: "video", key: "modeVideo", icon: "🎬" },
];

const SUGGESTIONS = [
  { ar: "اشرح لي الذكاء الاصطناعي ببساطة", en: "Explain AI simply" },
  { ar: "اكتب خطة عمل لمشروع صغير", en: "Draft a small project plan" },
  { ar: "ساعدني في كتابة دالة بايثون", en: "Help me write a Python function" },
  { ar: "ترجم هذه الجملة إلى الإنجليزية", en: "Translate a sentence to English" },
];

type SpeechEvent = { results: { [i: number]: { [j: number]: { transcript: string } } } };
type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type SpeechRecCtor = new () => SpeechRec;

function getSpeechRecognition(): SpeechRecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function speechLang(lang: Lang): string {
  return lang === "ar" ? "ar-SA" : "en-US";
}

function speak(text: string, lang: Lang) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.replace(/[*#`_>]/g, ""));
  utterance.lang = speechLang(lang);
  window.speechSynthesis.speak(utterance);
}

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

function makeMessage(role: "user" | "assistant", parts: UIMessage["parts"]): UIMessage {
  return { id: crypto.randomUUID(), role, parts };
}

/** Save without large base64 images, which would exceed localStorage limits. */
function saveMessages(list: UIMessage[]) {
  try {
    const light = list.map((m) => ({
      ...m,
      parts: m.parts.filter((p) => !(p.type === "file" && p.url.startsWith("data:"))),
    }));
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(light));
  } catch {
    /* storage full or unavailable */
  }
}

export default function Chat() {
  const { settings } = useSettings();
  const lang = settings.lang;
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("chat");
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [localBusy, setLocalBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRec | null>(null);
  const prevStatus = useRef<string>("ready");

  const { messages, sendMessage, setMessages, status, error, stop } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const isBusy = status === "submitted" || status === "streaming" || localBusy;

  // Restore saved chat, listen for "clear", and detect speech support
  useEffect(() => {
    try {
      const saved = localStorage.getItem(MESSAGES_KEY);
      if (saved) setMessages(JSON.parse(saved) as UIMessage[]);
    } catch {
      /* ignore corrupt storage */
    }
    setSpeechSupported(getSpeechRecognition() !== null);
    const onClear = () => setMessages([]);
    window.addEventListener("chat-cleared", onClear);
    return () => {
      window.removeEventListener("chat-cleared", onClear);
      recognitionRef.current?.stop();
    };
  }, [setMessages]);

  // Save the conversation once a text response finishes
  useEffect(() => {
    if ((prevStatus.current === "streaming" || prevStatus.current === "submitted") && status === "ready") {
      saveMessages(messages);
    }
    prevStatus.current = status;
  }, [status, messages]);

  // Auto-scroll to the newest message
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status, localBusy]);

  // Auto-grow the textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  function submitChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    sendMessage({ text: trimmed }, { body: { model: settings.model } });
    setInput("");
  }

  async function generateImage(prompt: string) {
    const userMsg = makeMessage("user", [{ type: "text", text: `🖼️ ${prompt}` }]);
    const pending = makeMessage("assistant", [{ type: "text", text: t(lang, "generating") }]);
    const base = [...messages, userMsg, pending];
    setMessages(base);
    setInput("");
    setLocalBusy(true);
    try {
      const res = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, width: 1024, height: 1024 }),
      });
      const data = (await res.json()) as { dataUrl?: string; mediaType?: string; error?: string };
      if (!res.ok || !data.dataUrl) throw new Error(data.error ?? "Image generation failed");
      const done = makeMessage("assistant", [
        { type: "file", mediaType: data.mediaType ?? "image/jpeg", url: data.dataUrl, filename: "image.jpg" },
      ]);
      const final = [...messages, userMsg, done];
      setMessages(final);
      saveMessages(final);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const failed = makeMessage("assistant", [{ type: "text", text: `${t(lang, "error")}: ${msg}` }]);
      setMessages([...messages, userMsg, failed]);
    } finally {
      setLocalBusy(false);
    }
  }

  async function generateVideo(prompt: string) {
    const userMsg = makeMessage("user", [{ type: "text", text: `🎬 ${prompt}` }]);
    const pending = makeMessage("assistant", [{ type: "text", text: t(lang, "generatingVideo") }]);
    setMessages([...messages, userMsg, pending]);
    setInput("");
    setLocalBusy(true);
    try {
      const res = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = (await res.json()) as { requestId?: string; error?: string };
      if (!res.ok || !data.requestId) throw new Error(data.error ?? "Video request failed");

      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        const s = await fetch(`/api/video?id=${encodeURIComponent(data.requestId)}`);
        const sj = (await s.json()) as { status?: string; videoUrl?: string | null; error?: string };
        if (sj.error) throw new Error(sj.error);
        if (sj.status === "COMPLETED" && sj.videoUrl) {
          const done = makeMessage("assistant", [
            { type: "file", mediaType: "video/mp4", url: sj.videoUrl, filename: "video.mp4" },
          ]);
          const final = [...messages, userMsg, done];
          setMessages(final);
          saveMessages(final);
          return;
        }
      }
      throw new Error("Timed out");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const failed = makeMessage("assistant", [{ type: "text", text: `${t(lang, "error")}: ${msg}` }]);
      setMessages([...messages, userMsg, failed]);
    } finally {
      setLocalBusy(false);
    }
  }

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    if (mode === "image") return void generateImage(trimmed);
    if (mode === "video") return void generateVideo(trimmed);
    submitChat(trimmed);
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

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const SR = getSpeechRecognition();
    if (!SR) return;
    const rec = new SR();
    rec.lang = speechLang(lang);
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  function newChat() {
    localStorage.removeItem(MESSAGES_KEY);
    setMessages([]);
  }

  const placeholder =
    mode === "image"
      ? t(lang, "imagePlaceholder")
      : mode === "video"
        ? t(lang, "videoPlaceholder")
        : t(lang, "placeholder");

  return (
    <div className="relative flex h-full flex-col">
      {/* Top bar: only chat actions, settings live inside the chat box */}
      <div className="flex items-center justify-end gap-2 border-b border-white/10 px-4 py-2">
        <button
          onClick={newChat}
          disabled={messages.length === 0 || isBusy}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-zinc-300 transition hover:bg-white/5 disabled:opacity-40"
        >
          {t(lang, "newChat")}
        </button>
        <button
          onClick={() => setShowSettings(true)}
          aria-label={t(lang, "openSettings")}
          title={t(lang, "openSettings")}
          className="grid size-8 place-items-center rounded-lg border border-white/10 text-zinc-300 transition hover:bg-white/5"
        >
          ⚙️
        </button>
      </div>

      {/* Messages */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
          {messages.length === 0 && (
            <div className="mt-12 flex flex-col items-center gap-6 text-center">
              <h2 className="bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-3xl font-bold text-transparent">
                {t(lang, "emptyTitle")}
              </h2>
              <p className="text-zinc-400">{t(lang, "emptySub")}</p>
              <div className="grid w-full gap-3 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.en}
                    onClick={() => submitChat(s.ar)}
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
            const isUser = m.role === "user";
            const text = messageText(m);
            return (
              <div key={m.id} className="flex justify-start gap-3">
                <div
                  className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    isUser ? "bg-zinc-700 text-zinc-200" : "bg-gradient-to-br from-violet-500 to-cyan-400 text-white"
                  }`}
                >
                  {isUser ? (lang === "ar" ? "أنت" : "You") : "AI"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`rounded-2xl px-4 py-3 leading-7 ${isUser ? "bg-white/[0.06]" : "bg-transparent"}`}>
                    {m.parts.map((part, i) => {
                      if (part.type === "text") {
                        return (
                          <div
                            key={i}
                            dir={directionOf(part.text)}
                            className="prose prose-invert max-w-none prose-pre:border prose-pre:border-white/10 prose-pre:bg-zinc-900"
                          >
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{part.text}</ReactMarkdown>
                          </div>
                        );
                      }
                      if (part.type === "file" && part.mediaType.startsWith("image/")) {
                        // eslint-disable-next-line @next/next/no-img-element
                        return <img key={i} src={part.url} alt="" className="mt-2 w-full max-w-md rounded-xl" />;
                      }
                      if (part.type === "file" && part.mediaType.startsWith("video/")) {
                        return (
                          <video key={i} src={part.url} controls className="mt-2 w-full max-w-md rounded-xl" />
                        );
                      }
                      return null;
                    })}
                  </div>
                  {!isUser && text && !text.startsWith("⏳") && (
                    <button
                      onClick={() => speak(text, lang)}
                      className="mt-1 rounded-md px-2 py-1 text-xs text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                    >
                      🔊 {t(lang, "speak")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {status === "submitted" && (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <span className="size-2 animate-pulse rounded-full bg-violet-400" />
              {t(lang, "thinking")}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {t(lang, "error")}: {error.message}
            </div>
          )}
        </div>
      </main>

      {/* Input */}
      <footer className="border-t border-white/10 bg-zinc-950 px-4 py-3">
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          <div className="flex gap-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-full px-3 py-1 text-xs transition ${
                  mode === m.id
                    ? "bg-gradient-to-r from-violet-500 to-cyan-500 text-white"
                    : "border border-white/10 text-zinc-400 hover:bg-white/5"
                }`}
              >
                {m.icon} {t(lang, m.key)}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="flex items-end gap-2">
            {speechSupported && mode === "chat" && (
              <button
                type="button"
                onClick={toggleListening}
                aria-label={t(lang, "listen")}
                title={t(lang, "listen")}
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border text-lg transition ${
                  listening
                    ? "animate-pulse border-red-400/60 bg-red-500/20 text-red-300"
                    : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
                }`}
              >
                🎤
              </button>
            )}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder={placeholder}
              className="max-h-[200px] flex-1 resize-none rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
            />
            {isBusy && mode === "chat" ? (
              <button
                type="button"
                onClick={() => stop()}
                className="h-12 rounded-2xl bg-zinc-700 px-5 text-sm font-medium hover:bg-zinc-600"
              >
                {t(lang, "stop")}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() || isBusy}
                className="h-12 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
              >
                {t(lang, "send")}
              </button>
            )}
          </form>
        </div>
      </footer>

      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
    </div>
  );
}
