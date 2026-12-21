"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AccountLayout } from "@/components/account/AccountLayout";
import { useAuth } from "@/components/auth/AuthProvider";
import { updateProfile } from "@/lib/auth/actions";

export default function AccountProfilePage() {
  const { user, isLoading, refresh } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [newsletter, setNewsletter] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setNewsletter(user.newsletter ?? true);
    }
  }, [user]);

  if (isLoading || !user) {
    return (
      <AccountLayout title="Profile" subtitle="Update your personal details and newsletter preferences.">
        <p className="text-sm text-muted-foreground">Loading your profile…</p>
      </AccountLayout>
    );
  }

  const emailChanged = email.trim().toLowerCase() !== (user.email || "").toLowerCase();

  return (
    <AccountLayout title="Profile" subtitle="Update your personal details and newsletter preferences.">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            const res = await updateProfile({
              name: name.trim(),
              phone: phone.trim(),
              email: email.trim(),
              newsletter,
            });
            if (res.ok) {
              toast.success(res.message || "Profile saved.");
              await refresh();
            } else {
              toast.error(res.error || "Could not save profile.");
            }
          } catch {
            toast.error("Could not save profile.");
          } finally {
            setSaving(false);
          }
        }}
        className="max-w-xl space-y-5 rounded-lg border border-border bg-card p-6"
      >
        <div>
          <label htmlFor="prof-name" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Full name
          </label>
          <input id="prof-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm" required />
        </div>
        <div>
          <label htmlFor="prof-email" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Email address
          </label>
          <input id="prof-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm" required />
          {emailChanged && (
            <p className="mt-1 text-xs text-primary">Changing your email will require re-verification.</p>
          )}
        </div>
        <div>
          <label htmlFor="prof-phone" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Phone number
          </label>
          <input id="prof-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm" />
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm">
          <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} className="mt-1 size-4 accent-primary" />
          <span>
            <strong className="block font-medium text-foreground">Sunday Reading Letter</strong>
            <span className="text-xs text-muted-foreground">One short note a week with staff picks and restocks.</span>
          </span>
        </label>
        <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>
    </AccountLayout>
  );
}
