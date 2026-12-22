"use client";

import { useEffect } from "react";
import Nav from "./Nav";
import { useSettings } from "../lib/useSettings";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();

  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.lang;
    root.dir = settings.lang === "ar" ? "rtl" : "ltr";
    root.dataset.theme = settings.theme;
  }, [settings]);

  return (
    <div className="flex h-dvh flex-col">
      <Nav />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
