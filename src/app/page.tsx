"use client";

import { RecentReviews } from "@/components/books/Reviewing";
import { Navbar } from "@/components/home/Navbar";
import { Hero } from "@/components/home/Hero";
import {
  TrustStrip,
  FeaturedBooks,
  Categories,
  Bestsellers,
  NewArrivals,
  Editorial,
  Newsletter,
  Footer,
} from "@/components/home/Sections";

export default function HomePage() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        <TrustStrip />
        <FeaturedBooks />
        <Categories />
        <Bestsellers />
        <NewArrivals />
        <Editorial />
        <RecentReviews />
        <Newsletter />
      </main>
      <Footer />
    </>
  );
}
