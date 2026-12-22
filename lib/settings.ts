export type Lang = "ar" | "en";
export type Theme = "dark" | "light";

export type Settings = {
  model: string;
  theme: Theme;
  lang: Lang;
};

export const DEFAULT_SETTINGS: Settings = {
  model: "openrouter/free",
  theme: "dark",
  lang: "ar",
};

export const SETTINGS_KEY = "ai-chat-settings";
export const MESSAGES_KEY = "ai-chat-messages";

/** Accepts OpenRouter-style model slugs such as "vendor/model:tag". */
export const MODEL_PATTERN = /^[a-z0-9._-]+\/[a-z0-9._:-]+$/i;

export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("settings-changed"));
}
