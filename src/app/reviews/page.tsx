import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { RecentReviews } from "@/components/books/Reviewing";

export default function ReviewsPage() {
  return (
    <>
      <Navbar />
      <main id="main"><RecentReviews all /></main>
      <Footer />
    </>
  );
}
