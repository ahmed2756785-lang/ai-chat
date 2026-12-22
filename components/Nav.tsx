"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import { useSettings } from "../lib/useSettings";
import { t, type Key } from "../lib/i18n";

const LINKS: { href: string; key: Key }[] = [
  { href: "/", key: "chat" },
  { href: "/images", key: "images" },
  { href: "/video", key: "video" },
  { href: "/settings", key: "settings" },
];

export default function Nav() {
  const pathname = usePathname();
  const { settings } = useSettings();
  const lang = settings.lang;

  return (
    <nav className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-zinc-950/80 px-4 py-2.5 backdrop-blur">
      <Link href="/" className="flex items-center gap-2">
        <Logo size={32} />
        <span className="font-semibold">{t(lang, "brand")}</span>
      </Link>
      <div className="flex items-center gap-1 overflow-x-auto">
        {LINKS.map((l) => {
          const active = pathname === l.href;
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition ${
                active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
              }`}
            >
              {t(lang, l.key)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
