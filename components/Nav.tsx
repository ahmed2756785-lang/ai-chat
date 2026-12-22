"use client";

import Link from "next/link";
import Logo from "./Logo";
import { useSettings } from "../lib/useSettings";
import { t } from "../lib/i18n";

export default function Nav() {
  const { settings } = useSettings();
  const lang = settings.lang;

  return (
    <nav className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-zinc-950/80 px-4 py-2.5 backdrop-blur">
      <Link href="/" className="flex items-center gap-2">
        <Logo size={32} />
        <span className="font-semibold">{t(lang, "brand")}</span>
      </Link>
    </nav>
  );
}
