import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 className="text-7xl font-bold">404</h1>
      <p className="mt-4 text-muted-foreground">This page does not exist.</p>
      <Link href="/" className="mt-6 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
        Go home
      </Link>
    </main>
  );
}
