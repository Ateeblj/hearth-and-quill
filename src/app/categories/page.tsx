"use client";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { CategoriesIndexView } from "@/components/categories/CategoriesIndexView";

export default function CategoriesPage() {
  return (
    <>
      <Navbar />
      <main className="container-page py-10">
        <CategoriesIndexView />
      </main>
      <Footer />
    </>
  );
}
