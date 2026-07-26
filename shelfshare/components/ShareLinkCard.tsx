"use client";

import { useState } from "react";

export function ShareLinkCard({ shareUrl }: { shareUrl: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can be unavailable (older browsers, insecure context);
      // the link is still selectable text, so this is a soft failure.
    }
  }

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "My Shelfshare library", url: shareUrl });
        return;
      } catch {
        // user cancelled the share sheet — fall through to clipboard copy
      }
    }
    copy();
  };

  return (
    <div className="mb-4 flex items-center gap-3 rounded-xl bg-shelf-100 px-4 py-3 dark:bg-ink-800">
      <span className="text-xl" aria-hidden>
        🔗
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink-700 dark:text-shelf-100">Share your library</p>
        <p className="truncate text-xs text-ink-400">{shareUrl}</p>
      </div>
      <button
        type="button"
        onClick={share}
        className="min-h-9 shrink-0 rounded-lg bg-shelf-600 px-3 text-sm font-semibold text-white"
      >
        {copied ? "Copied!" : "Share"}
      </button>
    </div>
  );
}
