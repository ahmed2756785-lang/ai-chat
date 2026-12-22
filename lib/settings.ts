"use client";

import { useEffect, useState } from "react";

export const MODELS = [
  { id: "openrouter/free", label: "تلقائي مجاني (OpenRouter)" },
  { id: "meta-llama/llama-3.3-70b-instruct", label: "Llama 3.3 70B (مدفوع)" },
];

export type Settings = {
  model: string;
  systemPrompt: string;
  lang: "ar" | "en";
  voiceReply: boolean;
};

const DEFAULTS: Settings = {
  model: MODELS[0].id,
  systemPrompt: "",
  lang: "ar",
  voiceReply: false,
};

const STORAGE_KEY = "ai-chat-settings";

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);

  // Load saved settings after mount (avoids hydration mismatch)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setSettings({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {
      /* ignore corrupt storage */
    }
  }, []);

  function update(patch: Partial<Settings>) {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage may be unavailable */
      }
      return next;
    });
  }

  return { settings, update };
}
