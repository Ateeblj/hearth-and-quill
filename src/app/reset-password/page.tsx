"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { AuthSplitLayout } from "@/components/account/AuthSplitLayout";
import { useAuth } from "@/components/auth/AuthProvider";

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") ?? "";
  const { completeReset } = useAuth();
  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token.trim()) {
      setError("Reset token is required. Use the link from your email.");
      return;
    }
    if (password.length < 8 || password !== confirm) {
      setError("Passwords must match and be at least 8 characters long.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await completeReset(token.trim(), password);
      if (!res.ok) {
        setError(res.error || "Could not reset password.");
        return;
      }
      toast.success(res.message || "Password updated");
      router.push("/login");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      eyebrow="Password recovery"
      title="Choose a new password"
      subtitle="Single-use reset link · expires in 30 minutes."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {!tokenFromUrl && (
          <div>
            <label
              htmlFor="reset-token"
              className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Reset token
            </label>
            <input
              id="reset-token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token from email / console"
              className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        )}
        <div>
          <label
            htmlFor="reset-password"
            className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label
            htmlFor="reset-confirm"
            className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            Confirm password
          </label>
          <input
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="h-11 w-full rounded-md bg-primary text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
        >
          {submitting ? "Updating…" : "Update password"}
        </button>
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/login" className="underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="container-page py-16 text-center text-sm text-muted-foreground">Loading…</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
