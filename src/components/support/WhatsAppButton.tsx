"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";

const NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

/** wa.me link for the shop's WhatsApp number, or null when no number is configured. */
export function whatsappLink(text = "Hello Hearth & Quill, I have a question.") {
  return NUMBER ? `https://wa.me/${NUMBER}?text=${encodeURIComponent(text)}` : null;
}

/** Floating "WhatsApp us" button (bottom-left, opposite the chat bubble). Hidden until a number is set. */
export function WhatsAppFloatingButton() {
  const pathname = usePathname();
  const href = whatsappLink();
  if (!href || pathname?.startsWith("/admin")) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Message us on WhatsApp"
      className="fixed bottom-5 left-5 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-medium text-white shadow-lg transition-transform hover:scale-105"
    >
      <MessageCircle className="size-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
