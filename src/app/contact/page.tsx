"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { openSupportChat } from "@/components/support/ChatwootWidget";
import { whatsappLink } from "@/components/support/WhatsAppButton";
import { TrackOrder } from "@/components/support/TrackOrder";
import { submitContactMessage } from "@/lib/storefront.functions";

export default function ContactPage() {
  const wa = whatsappLink();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await submitContactMessage({ name, email, message });
      if (res.ok) {
        toast.success("Message sent! We'll reply within one working day.");
        setName("");
        setEmail("");
        setMessage("");
      } else {
        toast.error(res.error || "Could not send message.");
      }
    } catch {
      toast.error("Could not send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="container-page max-w-xl py-16">
        <h1 className="font-display text-4xl font-semibold">Support</h1>
        <p className="mt-2 text-muted-foreground">We usually reply within one working day.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button type="button" onClick={openSupportChat}>Chat with us</Button>
          {wa && (
            <Button asChild variant="outline">
              <a href={wa} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a>
            </Button>
          )}
        </div>
        <TrackOrder />
        <form className="mt-8 space-y-4" onSubmit={(e) => void handleSubmit(e)}>
          <Input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
          <Input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
          <textarea name="message" value={message} onChange={(e) => setMessage(e.target.value)} required rows={5} placeholder="Message" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
          <Button type="submit" disabled={sending}>{sending ? "Sending…" : "Send message"}</Button>
        </form>
        <p className="mt-8 text-sm text-muted-foreground">hello@hearthandquill.com</p>
      </main>
      <Footer />
    </>
  );
}