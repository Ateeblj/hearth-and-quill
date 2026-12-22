"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/constants";
import { trackOrder } from "@/lib/track.functions";

type Result = Awaited<ReturnType<typeof trackOrder>>;

export function TrackOrder() {
    const [reference, setReference] = useState("");
    const [contact, setContact] = useState("");
    const [result, setResult] = useState<Result | null>(null);
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        setResult(null);
        try {
            setResult(await trackOrder({ reference, contact }));
        } catch {
            setResult({ ok: false, message: "Could not track the order. Please try again." });
        } finally {
            setLoading(false);
        }
    }

    return (
        <section id="track" className="mt-8 rounded-lg border border-border bg-card p-5">
            <h2 className="font-display text-2xl">Track your parcel</h2>
            <p className="mt-1 text-sm text-muted-foreground">No account needed.</p>
            <form className="mt-4 space-y-3" onSubmit={(e) => void handleSubmit(e)}>
                <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Order ID (BK-12345) or tracking number" aria-label="Order ID or tracking number" required />
                <Input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email or phone used for the order" aria-label="Email or phone" required />
                <Button type="submit" disabled={loading}>{loading ? "Checking…" : "Track order"}</Button>
            </form>
            <div aria-live="polite" className="mt-4 text-sm">
                {result && !result.ok && <p className="text-destructive">{result.message}</p>}
                {result?.ok && (
                    <div className="space-y-1">
                        <p className="font-medium">
                            {result.order.orderNumber}: <span className="capitalize">{result.order.status}</span>
                        </p>
                        {result.order.placedAt && <p>Placed: {new Date(result.order.placedAt).toLocaleDateString("en-PK")}</p>}
                        <p>Tracking number: {result.order.trackingNumber || "not assigned yet"}</p>
                        <p>{result.order.items.join(", ")}</p>
                        <p>Total: {formatPrice(result.order.total)}</p>
                    </div>
                )}
            </div>
        </section>
    );
}