"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AccountLayout } from "@/components/account/AccountLayout";
import {
  addMyAddress,
  deleteMyAddress,
  getMyAddresses,
  setDefaultMyAddress,
} from "@/lib/auth/actions";

type SavedAddress = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
};

const PK_PHONE = /^(\+92|0)3\d{2}[\s-]?\d{7}$/;

export default function AccountAddressesPage() {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [label, setLabel] = useState("Home");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("Lahore");
  const [postalCode, setPostalCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyAddresses()
      .then((res) => {
        if (!cancelled && res.ok) setAddresses(res.addresses);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !line1.trim() || !city.trim()) {
      setError("Please fill in recipient name, street address, and city.");
      return;
    }
    if (!PK_PHONE.test(phone.trim())) {
      setError("Enter a valid Pakistan mobile number (e.g. +92 300 1234567 or 0300-1234567).");
      return;
    }
    if (postalCode.trim() && !/^\d{5}$/.test(postalCode.trim())) {
      setError("Pakistan postal codes are 5 digits (e.g. 54660).");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await addMyAddress({
        label: label.trim() || "Home",
        fullName: fullName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        line2: line2.trim(),
        city: city.trim(),
        state: "",
        postalCode: postalCode.trim(),
        isDefault: addresses.length === 0,
      });
      if (res.ok) {
        setAddresses(res.addresses);
        setAdding(false);
        setFullName("");
        setPhone("");
        setLine1("");
        setLine2("");
        setPostalCode("");
        toast.success("Address saved");
      } else {
        setError(("error" in res && res.error) || "Could not save address.");
      }
    } catch {
      setError("Could not save address.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AccountLayout title="Saved Addresses" subtitle="Manage your delivery addresses across Pakistan.">
      <div className="mb-6 flex justify-end">
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4" /> {adding ? "Cancel" : "Add new address"}
        </button>
      </div>

      {adding && (
        <form onSubmit={(e) => void handleAdd(e)} className="mb-8 space-y-4 rounded-lg border border-border bg-card p-6" noValidate>
          <p className="eyebrow">New delivery address</p>
          {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (Home, Studio…)" className="h-11 rounded-md border border-input bg-paper px-3 text-sm" />
            <input required value={fullName} onChange={(e) => setFullName(e.target.value.replace(/[^a-zA-Z\u00C0-\u024F\s'.-]/g, "").slice(0, 100))} placeholder="Recipient full name" className="h-11 rounded-md border border-input bg-paper px-3 text-sm" />
            <input required value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s()-]/g, "").slice(0, 16))} inputMode="tel" placeholder="+92 300 1234567" className="h-11 rounded-md border border-input bg-paper px-3 text-sm" />
            <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City (Lahore, Karachi, Islamabad…)" className="h-11 rounded-md border border-input bg-paper px-3 text-sm" />
            <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="House / Flat & Street" className="h-11 rounded-md border border-input bg-paper px-3 text-sm sm:col-span-2" />
            <input value={line2} onChange={(e) => setLine2(e.target.value)} placeholder="Area / Sector (e.g. Gulberg III)" className="h-11 rounded-md border border-input bg-paper px-3 text-sm" />
            <input value={postalCode} onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="5-digit postal code" className="h-11 rounded-md border border-input bg-paper px-3 text-sm" />
          </div>
          <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60">
            {saving ? "Saving…" : "Save address"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading addresses…</p>
      ) : addresses.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No saved addresses yet. Add one above for faster checkout.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <article key={addr.id} className="flex flex-col justify-between rounded-lg border border-border bg-card p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl text-foreground">{addr.label}</span>
                  {addr.isDefault && (
                    <span className="inline-flex items-center gap-1 rounded-sm bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
                      <Check className="size-3" /> Default
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm font-medium text-foreground">{addr.fullName}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}, {addr.city} {addr.postalCode}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{addr.phone}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                {!addr.isDefault ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await setDefaultMyAddress(addr.id);
                      if (res.ok) {
                        setAddresses(res.addresses);
                        toast.success(`Set "${addr.label}" as default`);
                      }
                    }}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Set as default
                  </button>
                ) : (
                  <span className="text-xs text-muted-foreground">Used at checkout</span>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const res = await deleteMyAddress(addr.id);
                    if (res.ok) {
                      setAddresses(res.addresses);
                      toast.success("Address removed");
                    }
                  }}
                  aria-label={`Remove ${addr.label}`}
                  className="grid size-9 place-items-center rounded text-muted-foreground hover:bg-secondary hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </AccountLayout>
  );
}
