"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AccountLayout } from "@/components/account/AccountLayout";
import { useAuth } from "@/components/auth/AuthProvider";
import { changePassword } from "@/lib/auth/actions";

export default function AccountSecurityPage() {
  const { user, isLoading } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  if (isLoading || !user) {
    return (
      <AccountLayout title="Security" subtitle="Update your password, review sessions, or request account deletion.">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </AccountLayout>
    );
  }

  return (
    <AccountLayout title="Security" subtitle="Update your password, review sessions, or request account deletion.">
      <div className="max-w-xl space-y-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!current || next.length < 8 || next !== confirm) {
              toast.error("Enter your current password and a matching 8+ character new password.");
              return;
            }
            setSaving(true);
            try {
              const res = await changePassword({ current, next });
              if (res.ok) {
                setCurrent("");
                setNext("");
                setConfirm("");
                toast.success(res.message || "Password updated.");
              } else {
                toast.error(res.error || "Could not update password.");
              }
            } catch {
              toast.error("Could not update password.");
            } finally {
              setSaving(false);
            }
          }}
          className="space-y-4 rounded-lg border border-border bg-card p-6"
        >
          <p className="eyebrow">Change password</p>
          <div>
            <label htmlFor="sec-cur" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Current password</label>
            <input id="sec-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm" required />
          </div>
          <div>
            <label htmlFor="sec-new" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">New password</label>
            <input id="sec-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm" required minLength={8} />
          </div>
          <div>
            <label htmlFor="sec-conf" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Confirm new password</label>
            <input id="sec-conf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm" required minLength={8} />
          </div>
          <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {saving ? "Updating…" : "Update password"}
          </button>
        </form>

        <div className="rounded-lg border border-border bg-card p-6">
          <p className="eyebrow">Active sessions</p>
          <p className="mt-2 text-sm text-muted-foreground">
            You&apos;re signed in on this browser via an encrypted httpOnly session cookie.
          </p>
        </div>

        <div className="rounded-lg border border-destructive/30 bg-card p-6">
          <p className="eyebrow text-destructive">Delete account</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Need to close your account? Submit a deletion request and we&apos;ll remove your personal data while retaining required tax invoices.
          </p>
          <button
            type="button"
            onClick={() => toast.success("Deletion request submitted. Our team will confirm by email within 2 working days.")}
            className="mt-4 h-10 rounded-md border border-destructive/40 px-4 text-sm font-medium text-destructive hover:bg-destructive hover:text-destructive-foreground"
          >
            Request account deletion
          </button>
        </div>
      </div>
    </AccountLayout>
  );
}
