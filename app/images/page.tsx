"use client";

import { useState, type FormEvent } from "react";
import { useSettings } from "../../lib/useSettings";
import { t } from "../../lib/i18n";

const SIZES = [
  { label: "1:1", w: 1024, h: 1024 },
  { label: "16:9", w: 1280, h: 720 },
  { label: "9:16", w: 720, h: 1280 },
];

type Item = { id: number; url: string; prompt: string };

export default function ImagesPage() {
  const { settings } = useSettings();
  const lang = settings.lang;
  const [prompt, setPrompt] = useState("");
  const [sizeIdx, setSizeIdx] = useState(0);
  const [items, setItems] = useState<Item[]>([]);

  function generate(e: FormEvent) {
    e.preventDefault();
    const text = prompt.trim();
    if (!text) return;
    const s = SIZES[sizeIdx];
    const seed = Date.now();
    // Pollinations returns the image directly from this URL, with no API key
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(text)}?width=${s.w}&height=${s.h}&nologo=true&seed=${seed}`;
    setItems((prev) => [{ id: seed, url, prompt: text }, ...prev]);
    setPrompt("");
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">{t(lang, "imagesTitle")}</h1>
          <p className="text-sm text-zinc-400">{t(lang, "imagesDesc")}</p>
        </header>

        <form onSubmit={generate} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={2}
            placeholder={t(lang, "promptPlaceholder")}
            className="resize-none rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <span>{t(lang, "size")}:</span>
              {SIZES.map((s, i) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setSizeIdx(i)}
                  className={`rounded-lg px-3 py-1 transition ${
                    i === sizeIdx ? "bg-violet-500/30 text-white" : "border border-white/10 hover:bg-white/5"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!prompt.trim()}
              className="rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-6 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {t(lang, "generate")}
            </button>
          </div>
        </form>

        {items.length === 0 ? (
          <p className="text-center text-sm text-zinc-500">{t(lang, "imagesEmpty")}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map((item) => (
              <figure key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.url} alt={item.prompt} loading="lazy" className="w-full bg-zinc-900 object-cover" />
                <figcaption className="flex items-center justify-between gap-3 p-3 text-sm">
                  <span className="line-clamp-2 text-zinc-300">{item.prompt}</span>
                  <a
                    href={item.url}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg border border-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/5"
                  >
                    {t(lang, "download")}
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
