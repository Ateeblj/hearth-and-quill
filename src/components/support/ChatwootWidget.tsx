"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    chatwootSDK?: { run: (opts: { websiteToken: string; baseUrl: string }) => void };
    chatwootSettings?: Record<string, unknown>;
    $chatwoot?: { toggle: (state?: "open" | "close") => void; toggleBubbleVisibility: (state: "show" | "hide") => void };
  }
}

// The website token is public by design (it is visible in any Chatwoot widget snippet).
const BASE_URL = process.env.NEXT_PUBLIC_CHATWOOT_BASE_URL || "https://rails-production-09c9843e.up.railway.app";
const TOKEN = process.env.NEXT_PUBLIC_CHATWOOT_TOKEN || "a4NKXFeXYDqAjAMmeDBtGjhY";

/** Customer-support chat bubble (Chatwoot). Hidden inside the admin area. */
export function ChatwootWidget() {
  const pathname = usePathname();
  const hidden = pathname?.startsWith("/admin") ?? false;

  useEffect(() => {
    window.chatwootSettings = { position: "right", type: "standard", launcherTitle: "Chat with us" };
  }, []);

  // Show/hide the bubble as the visitor moves around (it may not be loaded yet, so also listen for ready).
  useEffect(() => {
    const apply = () => window.$chatwoot?.toggleBubbleVisibility(hidden ? "hide" : "show");
    apply();
    window.addEventListener("chatwoot:ready", apply);
    return () => window.removeEventListener("chatwoot:ready", apply);
  }, [hidden]);

  return (
    <Script
      id="chatwoot-sdk"
      src={`${BASE_URL}/packs/js/sdk.js`}
      strategy="afterInteractive"
      onLoad={() => {
        if (!window.$chatwoot) window.chatwootSDK?.run({ websiteToken: TOKEN, baseUrl: BASE_URL });
      }}
    />
  );
}

/** Opens the chat window (used by the "Chat with us" button on the contact page). */
export function openSupportChat() {
  window.$chatwoot?.toggle("open");
}
