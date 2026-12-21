import type { Metadata } from "next";
import { Cormorant_Garamond, Karla } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { CartProvider } from "@/components/home/cart";
import { Toaster } from "@/components/ui/sonner";
import { ChatwootWidget } from "@/components/support/ChatwootWidget";
import { WhatsAppFloatingButton } from "@/components/support/WhatsAppButton";

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-serif-face",
});

const sans = Karla({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-face",
});

export const metadata: Metadata = {
  title: "Hearth & Quill",
  description: "Independent bookstore — curated titles, thoughtful reads.",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <AuthProvider>
          <CartProvider>
            {children}
            <Toaster />
            <ChatwootWidget />
            <WhatsAppFloatingButton />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
