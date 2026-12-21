"use client";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqs = [
  { q: "How long does delivery take?", a: "Most orders dispatch within 24 hours and arrive in 2–5 working days across Pakistan." },
  { q: "Can I return a book?", a: "Yes — unused books in original condition can be returned within 14 days of delivery." },
  { q: "Do you ship internationally?", a: "Currently we focus on Pakistan. International shipping is on our roadmap." },
  { q: "Are prices in PKR?", a: "Yes. All prices are shown in Pakistani Rupees." },
];

export default function FaqPage() {
  return (
    <>
      <Navbar />
      <main className="container-page py-16 max-w-2xl">
        <h1 className="font-display text-4xl font-semibold">FAQ</h1>
        <Accordion type="single" collapsible className="mt-8">
          {faqs.map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`}>
              <AccordionTrigger>{f.q}</AccordionTrigger>
              <AccordionContent>{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </main>
      <Footer />
    </>
  );
}
