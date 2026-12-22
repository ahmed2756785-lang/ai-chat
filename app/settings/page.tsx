"use client";

import { useState } from "react";
import { useSettings } from "../../lib/useSettings";
import { t } from "../../lib/i18n";
import { DEFAULT_SETTINGS, MESSAGES_KEY, MODEL_PATTERN, type Lang, type Theme } from "../../lib/settings";

export default function SettingsPage() {
  const { settings, update } = useSettings();
  const lang = settings.lang;
  const [custom, setCustom] = useState("");
  const [notice, setNotice] = useState("");

  function applyCustomModel() {
    const value = custom.trim();
    if (!MODEL_PATTERN.test(value)) {
      setNotice(t(lang, "badModel"));
      return;
    }
    update({ model: value });
    setCustom("");
    setNotice(t(lang, "saved"));
  }

  function clearChats() {
    if (!window.confirm(t(lang, "clearConfirm"))) return;
    localStorage.removeItem(MESSAGES_KEY);
    window.dispatchEvent(new Event("chat-cleared"));
    setNotice(t(lang, "clearDone"));
  }

  const isAuto = settings.model === DEFAULT_SETTINGS.model;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
        <h1 className="text-2xl font-bold">{t(lang, "settingsTitle")}</h1>

        {/* Model */}
        <section className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-semibold">{t(lang, "model")}</h2>
          <p className="text-sm text-zinc-400">
            {t(lang, "currentModel")}: <span className="font-mono text-zinc-200">{settings.model}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => update({ model: DEFAULT_SETTINGS.model })}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                isAuto ? "bg-violet-500/30 text-white" : "border border-white/10 hover:bg-white/5"
              }`}
            >
              {t(lang, "autoModel")}
            </button>
          </div>
          <label className="text-sm text-zinc-400">{t(lang, "customModel")}</label>
          <div className="flex gap-2">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder={t(lang, "customPlaceholder")}
              dir="ltr"
              className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
            />
            <button
              onClick={applyCustomModel}
              disabled={!custom.trim()}
              className="rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              {t(lang, "apply")}
            </button>
          </div>
        </section>

        {/* Appearance */}
        <section className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-semibold">{t(lang, "theme")}</h2>
          <div className="flex gap-2">
            {(["dark", "light"] as Theme[]).map((th) => (
              <button
                key={th}
                onClick={() => update({ theme: th })}
                className={`rounded-lg px-4 py-1.5 text-sm transition ${
                  settings.theme === th ? "bg-violet-500/30 text-white" : "border border-white/10 hover:bg-white/5"
                }`}
              >
                {th === "dark" ? t(lang, "dark") : t(lang, "light")}
              </button>
            ))}
          </div>
        </section>

        {/* Language */}
        <section className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-semibold">{t(lang, "language")}</h2>
          <div className="flex gap-2">
            {(["ar", "en"] as Lang[]).map((lg) => (
              <button
                key={lg}
                onClick={() => update({ lang: lg })}
                className={`rounded-lg px-4 py-1.5 text-sm transition ${
                  settings.lang === lg ? "bg-violet-500/30 text-white" : "border border-white/10 hover:bg-white/5"
                }`}
              >
                {lg === "ar" ? t(lang, "arabic") : t(lang, "english")}
              </button>
            ))}
          </div>
        </section>

        {/* Data */}
        <section className="flex flex-col gap-3 rounded-2xl border border-red-500/20 bg-red-500/[0.04] p-5">
          <h2 className="font-semibold">{t(lang, "clear")}</h2>
          <p className="text-sm text-zinc-400">{t(lang, "clearDesc")}</p>
          <div>
            <button
              onClick={clearChats}
              className="rounded-lg border border-red-400/40 px-4 py-1.5 text-sm text-red-300 transition hover:bg-red-500/10"
            >
              {t(lang, "clear")}
            </button>
          </div>
        </section>

        {notice && <p className="text-sm text-emerald-300">{notice}</p>}
      </div>
    </div>
  );
}
