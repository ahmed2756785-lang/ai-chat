"use client";

import { useState } from "react";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function VideoStudio({ ar }: { ar: boolean }) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);
    setVideoUrl(null);
    setStatus(ar ? "بدأ التوليد..." : "Starting...");
    try {
      const start = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const startData = await start.json();
      if (!start.ok) throw new Error(startData.error ?? "Request failed");

      // Poll until the video is ready (videos take a few minutes)
      for (let i = 0; i < 120; i++) {
        await sleep(5000);
        const res = await fetch(`/api/video?id=${encodeURIComponent(startData.requestId)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Request failed");
        if (data.status === "COMPLETED") {
          if (!data.videoUrl) throw new Error(ar ? "لم يُرجع الخادم رابط الفيديو" : "No video URL returned");
          setVideoUrl(data.videoUrl);
          setStatus(null);
          return;
        }
        setStatus(ar ? `جارٍ التوليد (${data.status})...` : `Generating (${data.status})...`);
      }
      throw new Error(ar ? "انتهت المهلة قبل اكتمال الفيديو" : "Timed out before the video finished");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <div className="flex gap-2">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && generate()}
          placeholder={ar ? "صف المشهد الذي تريد تحويله إلى فيديو..." : "Describe the video scene..."}
          className="flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
        />
        <button
          onClick={generate}
          disabled={busy || !prompt.trim()}
          className="rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-5 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? (ar ? "جارٍ..." : "Working...") : ar ? "توليد" : "Generate"}
        </button>
      </div>

      {status && <p className="text-sm text-zinc-400">{status}</p>}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>
      )}
      {videoUrl && (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <video src={videoUrl} controls className="w-full rounded-2xl border border-white/10" />
      )}
    </div>
  );
}
