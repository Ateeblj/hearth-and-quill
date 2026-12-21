"use client";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main className="container-page py-16 max-w-3xl">
        <h1 className="font-display text-4xl font-semibold">About Hearth & Quill</h1>
        <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
          We are an independent bookstore devoted to carefully chosen titles, quiet corners,
          and the simple pleasure of the right book at the right time.
        </p>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          From literary fiction to practical non-fiction, every shelf is curated with intention.
          Visit us online or in spirit — we ship with care across Pakistan.
        </p>
      </main>
      <Footer />
    </>
  );
}
