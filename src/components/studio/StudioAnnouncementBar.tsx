import React from "react";
import Link from "next/link";
import { isSafeStudioUrl, type StudioChromeConfig } from "@/lib/website-studio";

export function StudioAnnouncementBar({
  announcement,
}: {
  announcement: StudioChromeConfig["announcement"];
}) {
  if (!announcement.enabled || !announcement.text.trim()) {
    return null;
  }

  const href =
    announcement.href && isSafeStudioUrl(announcement.href)
      ? announcement.href
      : "";

  const content = (
    <span className="font-mono text-[11px] uppercase tracking-[0.16em]">
      {announcement.text.trim()}
    </span>
  );

  return (
    <div
      role="region"
      aria-label="Studio announcement"
      className="w-full bg-vx-accent text-vx-accent-ink border-b border-vx-divider px-4 py-2 text-center"
    >
      {href ? (
        href.startsWith("https://") ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent-ink"
          >
            {content}
          </a>
        ) : (
          <Link
            href={href}
            className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent-ink"
          >
            {content}
          </Link>
        )
      ) : (
        content
      )}
    </div>
  );
}
