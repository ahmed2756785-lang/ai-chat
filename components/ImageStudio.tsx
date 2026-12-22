"use client";

import { useState } from "react";

export default function ImageStudio({ ar }: { ar: boolean }) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      setImages((prev) => [...data.images, ...prev]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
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
          placeholder={ar ? "صف الصورة التي تريدها..." : "Describe the image you want..."}
          className="flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
        />
        <button
          onClick={generate}
          disabled={busy || !prompt.trim()}
          className="rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-5 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? (ar ? "جارٍ التوليد..." : "Generating...") : ar ? "توليد" : "Generate"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {images.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={src} alt={prompt} className="w-full rounded-2xl border border-white/10" />
        ))}
      </div>
    </div>
  );
}
