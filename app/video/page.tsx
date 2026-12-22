"use client";

import { useSettings } from "../../lib/useSettings";
import { t } from "../../lib/i18n";

export default function VideoPage() {
  const { settings } = useSettings();
  const lang = settings.lang;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">{t(lang, "videoTitle")}</h1>
          <p className="text-sm text-zinc-400">{t(lang, "videoDesc")}</p>
        </header>

        <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <textarea
            disabled
            rows={3}
            placeholder={t(lang, "videoPlaceholder")}
            className="resize-none rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-zinc-100 placeholder:text-zinc-500 opacity-60"
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-amber-300/90">{t(lang, "videoNeedKey")}</p>
            <button
              disabled
              className="shrink-0 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-6 py-2 text-sm font-medium text-white opacity-40"
            >
              {t(lang, "generate")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
