"use client";

import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller, type FieldPath, type UseFormReturn } from "react-hook-form";
import { ArrowLeft, ArrowRight, Banknote, Check, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { createCashOrder } from "@/components/cart/cart.functions";
import {
  checkoutFormSchema,
  normalizePakistanPhone,
  provinces,
  cityProvince,
  sanitizeEmailInput,
  sanitizeNameInput,
  sanitizePhoneInput,
  sanitizePostalCodeInput,
  type CheckoutFormValues,
  type OrderSubmission,
} from "@/components/cart/checkout.schemas";
import { shippingCharge } from "@/components/cart/pricing";
import { paymentLabel } from "@/components/cart/payment-provider";
import { PAYMENT_METHODS } from "@/lib/payments/methods";
import { getCartProductVariant } from "@/components/cart/cart-model";
import { useCart } from "@/components/home/cart";
import { formatPrice } from "@/components/home/data";

const FORM_STORAGE_KEY = "hq-checkout-draft-v1";
const ORDER_KEY = "hq-cod-idempotency-v1";
const cities = ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Hyderabad", "Sialkot"];

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCart();
  const startedAt = useRef(0);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [website, setWebsite] = useState("");
  const [placedOrder, setPlacedOrder] = useState<{
    orderNumber: string;
    totalPkr: number;
    paymentMethod?: string;
    paymentStatus?: string;
    clientSecret?: string;
    redirectUrl?: string;
    paymentReference?: string;
  } | null>(null);
  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    mode: "onChange",
    reValidateMode: "onChange",
    defaultValues: {
      fullName: "", email: "", phone: "",
      shippingAddress: { line1: "", line2: "", city: "", province: "Punjab", postalCode: "" },
      billingSameAsShipping: true,
      billingAddress: { line1: "", line2: "", city: "", province: "Punjab", postalCode: "" },
      deliveryMethod: "standard", paymentMethod: "cod",
      deliveryNotes: "", orderNote: "", termsAccepted: false,
    },
  });

  useEffect(() => {
    startedAt.current = Date.now();
    try {
      const draft = window.sessionStorage.getItem(FORM_STORAGE_KEY);
      if (draft) {
        const parsed: unknown = JSON.parse(draft);
        const validDraft = checkoutFormSchema.safeParse(parsed);
        if (validDraft.success) form.reset(validDraft.data);
      }
    } catch {
      window.sessionStorage.removeItem(FORM_STORAGE_KEY);
    }
  }, [form.reset]);

  useEffect(() => {
    const subscription = form.watch((values, info) => {
      try {
        window.sessionStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(values));
      } catch {
        // The form remains usable if session storage is unavailable.
      }
      if (info.name === "orderNote" && typeof values.orderNote === "string") cart.setOrderNote(values.orderNote);
    });
    return () => subscription.unsubscribe();
  }, [form.watch, cart.setOrderNote]);

  useEffect(() => {
    if (cart.isReady && cart.orderNote && !form.getValues("orderNote")) form.setValue("orderNote", cart.orderNote);
  }, [cart.isReady, cart.orderNote, form]);

  useEffect(() => {
    if (cart.isReady && cart.lines.length === 0 && !placedOrder) {
      router.replace("/cart");
    }
  }, [cart.isReady, cart.lines.length, placedOrder, router]);

  if (!cart.isReady) return <CheckoutSkeleton />;
  if (cart.lines.length === 0 && !placedOrder) {
    return <div className="container-page py-20 text-center text-muted-foreground">Your cart is empty. Redirecting…</div>;
  }

  const values = form.watch();
  const deliveryCost = shippingCharge(cart.subtotal, values.deliveryMethod, cart.couponDiscount);
  const total = Math.max(0, cart.subtotal - cart.couponDiscount + deliveryCost);

  const nextStep = async () => {
    setSubmitError("");
    const valid = step === 1
      ? await form.trigger(["fullName", "email", "phone", "shippingAddress.line1", "shippingAddress.line2", "shippingAddress.city", "shippingAddress.province", "shippingAddress.postalCode", "billingSameAsShipping", "billingAddress.line1", "billingAddress.city", "billingAddress.province", "billingAddress.postalCode", "deliveryNotes"])
      : await form.trigger(["deliveryMethod", "paymentMethod"]);
    if (valid) setStep((current) => current === 1 ? 2 : 3);
    else setTimeout(() => document.querySelector("[aria-invalid='true']")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const placeOrder = async () => {
    setSubmitError("");
    const valid = await form.trigger();
    if (!valid) {
      const errs = form.formState.errors;
      const step2Error = Boolean(errs.deliveryMethod || errs.paymentMethod);
      const step3Error = Boolean(errs.termsAccepted);
      const next =
        step2Error && !errs.fullName && !errs.phone && !errs.shippingAddress
          ? 2
          : step3Error && !step2Error
            ? 3
            : 1;
      setStep(next as 1 | 2 | 3);
      const firstMsg =
        errs.termsAccepted?.message ||
        errs.fullName?.message ||
        errs.phone?.message ||
        errs.email?.message ||
        errs.shippingAddress?.line1?.message ||
        errs.shippingAddress?.postalCode?.message ||
        errs.shippingAddress?.city?.message ||
        "Please fix the highlighted fields before placing your order.";
      setSubmitError(String(firstMsg));
      window.setTimeout(() => {
        document.querySelector("[aria-invalid='true'], [role='alert']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return;
    }
    const formValues = form.getValues();
    if (!formValues.termsAccepted) {
      form.setError("termsAccepted", { type: "manual", message: "Accept the order and return terms to continue." });
      setStep(3);
      setSubmitError("Accept the order and return terms to continue.");
      return;
    }
    if (startedAt.current === 0) startedAt.current = Date.now();
    setSubmitting(true);
    try {
      let idempotencyKey = window.sessionStorage.getItem(ORDER_KEY);
      if (!idempotencyKey || !/^[0-9a-f-]{36}$/i.test(idempotencyKey)) {
        idempotencyKey = window.crypto.randomUUID();
        window.sessionStorage.setItem(ORDER_KEY, idempotencyKey);
      }
      const billingAddress = formValues.billingSameAsShipping ? undefined : {
        line1: formValues.billingAddress.line1,
        line2: formValues.billingAddress.line2,
        city: formValues.billingAddress.city,
        province: formValues.billingAddress.province as (typeof provinces)[number],
        postalCode: formValues.billingAddress.postalCode,
      };
      const payload: OrderSubmission = {
        idempotencyKey,
        contact: { name: formValues.fullName, email: formValues.email, phone: normalizePakistanPhone(formValues.phone) },
        shippingAddress: formValues.shippingAddress,
        billingSameAsShipping: formValues.billingSameAsShipping,
        ...(billingAddress ? { billingAddress } : {}),
        deliveryMethod: formValues.deliveryMethod,
        paymentMethod: formValues.paymentMethod,
        deliveryNotes: formValues.deliveryNotes,
        orderNote: formValues.orderNote,
        couponCode: cart.couponCodes[0] ?? cart.couponCode ?? "",
        couponCodes: cart.couponCodes,
        termsAccepted: true,
        website,
        startedAt: startedAt.current,
        items: cart.lines.map((line) => ({ bookId: line.bookId, format: line.format, quantity: line.quantity, priceAtAdd: line.priceAtAdd })),
      };
      const result = await createCashOrder({ data: payload });
      if (!result.ok) {
        setSubmitError(orderErrorMessage(result.error));
        window.setTimeout(() => {
          document.querySelector("[role='alert']")?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 50);
        return;
      }
      setPlacedOrder({
        orderNumber: result.orderNumber,
        totalPkr: result.totalPkr,
        paymentMethod: result.paymentMethod,
        paymentStatus: result.paymentStatus,
        clientSecret: result.clientSecret,
        redirectUrl: result.redirectUrl,
        paymentReference: result.paymentReference,
      });
      cart.clearCart();
      window.sessionStorage.removeItem(FORM_STORAGE_KEY);
      window.sessionStorage.removeItem(ORDER_KEY);
    } catch (err) {
      console.error("[placeOrder]", err);
      setSubmitError("We couldn’t place that order. Check your connection and try again — your cart is still saved.");
      window.setTimeout(() => {
        document.querySelector("[role='alert']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    const methodLabel = paymentLabel(placedOrder.paymentMethod || "cod");
    const awaiting = placedOrder.paymentStatus === "awaiting_payment";
    const isCod =
      placedOrder.paymentMethod === "cod" ||
      placedOrder.paymentMethod === "cash_on_delivery";
    return (
      <div className="min-h-screen bg-background">
        <CheckoutHeader />
        <main className="container-page grid min-h-[65vh] place-items-center py-12">
          <section className="max-w-lg text-center" aria-labelledby="order-success-title" role="status">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent text-accent-foreground">
              <Check className="size-7" aria-hidden />
            </span>
            <p className="eyebrow mt-5">{methodLabel}</p>
            <h1 id="order-success-title" className="mt-2 font-display text-4xl">
              {awaiting ? "Order placed — complete payment" : "Payment arranged — order confirmed"}
            </h1>
            <p className="mt-3 text-muted-foreground">
              Order <strong className="text-foreground">{placedOrder.orderNumber}</strong> is saved.
              {isCod
                ? " Payment will be collected in cash when your books are delivered. We’ll confirm delivery details by phone."
                : awaiting
                  ? " Finish payment to confirm dispatch."
                  : " Your payment has been recorded."}
            </p>
            <div className="mt-5 rounded-lg border border-border bg-card p-4 text-left">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Order summary</p>
              <p className="mt-1 font-semibold">Total {formatPrice(placedOrder.totalPkr)}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Method: {methodLabel}
                {isCod ? " · Pay on delivery" : ""}
              </p>
              {placedOrder.paymentReference && (
                <p className="mt-1 text-xs text-muted-foreground">Ref: {placedOrder.paymentReference}</p>
              )}
            </div>
            {placedOrder.redirectUrl && (
              <p className="mt-4">
                <Button asChild className="h-12">
                  <a href={placedOrder.redirectUrl}>Continue to EasyPaisa</a>
                </Button>
              </p>
            )}
            {placedOrder.clientSecret && placedOrder.paymentMethod === "stripe" && (
              <p className="mt-3 text-sm text-muted-foreground">
                Stripe client secret issued (sandbox). Integrate Stripe.js Elements here for live cards.
              </p>
            )}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button asChild className="h-12">
                <Link href={`/order/${placedOrder.orderNumber}/confirmation`}>
                  View receipt &amp; order details
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12">
                <Link href="/shop">Back to the shelf</Link>
              </Button>
            </div>
          </section>
        </main>
        <CheckoutFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-0">
      <CheckoutHeader />
      <main className="container-page py-7 md:py-10">
        <h1 className="font-display text-4xl">Checkout</h1>
        <p className="mt-1 text-sm text-muted-foreground">Guest checkout · COD, EasyPaisa or Card</p>
        <div className="pointer-events-none absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor="checkout-website">Website</label>
          <input id="checkout-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </div>
        <details className="mt-6 border border-border bg-card lg:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-medium">Order summary &amp; coupon</span>
            <span className="font-semibold tabular-nums">{formatPrice(total)}</span>
          </summary>
          <div className="border-t border-border">
            <OrderSummary deliveryMethod={values.deliveryMethod} showItems compact />
          </div>
        </details>

        <div className="mt-7 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
          <section className="min-w-0">
            <CheckoutStepper step={step} setStep={setStep} />
            {submitError && <div className="mt-5 border border-destructive/40 bg-destructive/5 p-4 text-sm" role="alert"><p>{submitError}</p>{(submitError.includes("price") || submitError.includes("stock") || submitError.includes("availability")) && <Link href="/cart" className="mt-2 inline-block font-medium underline underline-offset-4">Review your cart</Link>}</div>}
            {step === 1 && <ContactAndShipping form={form} />}
            {step === 2 && <DeliveryAndPayment form={form} subtotal={cart.subtotal} />}
            {step === 3 && <ReviewAndPlaceOrder form={form} setStep={setStep} />}
            <div className="mt-8 flex items-center gap-3 border-t border-border pt-5 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:bg-background max-md:px-4 max-md:py-3">
              {step > 1 && <Button type="button" variant="outline" className="h-12" onClick={() => setStep((current) => current === 3 ? 2 : 1)}><ArrowLeft /> Back</Button>}
              <span className="mr-auto text-sm text-muted-foreground md:hidden">Total {formatPrice(total)}</span>
              {step < 3 ? <Button type="button" className="h-12 flex-1 md:ml-auto md:max-w-xs" onClick={() => void nextStep()}>{step === 1 ? "Continue to delivery" : "Review order"} <ArrowRight /></Button> : <Button type="button" className="h-12 flex-1 md:ml-auto md:max-w-xs" onClick={() => void placeOrder()} disabled={submitting}>{submitting ? "Placing order…" : "Place order"} {!submitting && <ArrowRight />}</Button>}
            </div>
          </section>
          <aside className="hidden self-start lg:sticky lg:top-8 lg:block"><OrderSummary deliveryMethod={values.deliveryMethod} showItems compact /><Button asChild variant="link" className="mt-2 h-11 w-full"><Link href="/cart">Edit cart</Link></Button></aside>
        </div>
      </main>
      <CheckoutFooter />
    </div>
  );
}

function CheckoutHeader() {
  return <header className="border-b border-border bg-background"><div className="container-page flex min-h-16 items-center justify-between gap-4"><Link href="/" className="font-display text-2xl font-semibold">Hearth <span className="italic text-primary">&</span> Quill</Link><p className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex"><LockKeyhole className="size-4" aria-hidden />Secure checkout</p><Button asChild variant="ghost" className="h-11"><Link href="/cart"><ArrowLeft /> Back to cart</Link></Button></div></header>;
}

function CheckoutFooter() {
  return <footer className="border-t border-border py-5"><div className="container-page flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>Hearth &amp; Quill</span><span className="flex items-center gap-1"><ShieldCheck className="size-4" aria-hidden />COD · EasyPaisa · Card</span></div></footer>;
}

function CheckoutStepper({ step, setStep }: { step: 1 | 2 | 3; setStep: (step: 1 | 2 | 3) => void }) {
  const labels = ["Contact and shipping", "Delivery and payment", "Review and place order"] as const;
  return <nav aria-label="Checkout steps" className="border-b border-border pb-5"><ol className="grid grid-cols-3 gap-2">{labels.map((label, index) => { const number = (index + 1) as 1 | 2 | 3; const complete = number < step; return <li key={label}><Button type="button" variant="ghost" className={`h-auto w-full justify-start gap-2 px-1 py-2 text-left ${number === step ? "text-foreground" : "text-muted-foreground"}`} disabled={number > step} onClick={() => setStep(number)} aria-current={number === step ? "step" : undefined}><span className={`grid size-8 shrink-0 place-items-center rounded-full border text-sm ${number === step || complete ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{complete ? <Check className="size-4" aria-hidden /> : number}</span><span className="hidden text-xs leading-tight sm:block">{label}</span><span className="sr-only sm:hidden">{label}</span></Button></li>; })}</ol></nav>;
}

function ContactAndShipping({ form }: { form: UseFormReturn<CheckoutFormValues> }) {
  const billingSame = form.watch("billingSameAsShipping");
  return <section className="pt-6" aria-labelledby="contact-heading"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="contact-heading" className="font-display text-3xl">Contact and shipping</h2><p className="text-xs text-muted-foreground">Guest checkout is always available.</p></div><div className="mt-5 grid gap-4 sm:grid-cols-2"><TextField form={form} name="fullName" label="Full name" autoComplete="name" /><TextField form={form} name="email" label="Email address (optional)" type="email" autoComplete="email" /><TextField form={form} name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" /></div><fieldset className="mt-7"><legend className="font-display text-2xl">Shipping address</legend><AddressFields form={form} prefix="shippingAddress" /></fieldset><div className="mt-6 grid gap-3 sm:grid-cols-2"><TextField form={form} name="deliveryNotes" label="Delivery notes (optional)" autoComplete="off" placeholder="Landmark, gate, or preferred time" /></div><div className="mt-7 border-t border-border pt-5"><Controller name="billingSameAsShipping" control={form.control} render={({ field }) => <label className="flex min-h-11 items-center gap-3 text-sm"><Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} /><span>Billing address is the same as shipping</span></label>} />{!billingSame && <fieldset className="mt-4"><legend className="font-display text-2xl">Billing address</legend><AddressFields form={form} prefix="billingAddress" /></fieldset>}</div></section>;
}

function DeliveryAndPayment({ form, subtotal }: { form: UseFormReturn<CheckoutFormValues>; subtotal: number }) {
  const selected = form.watch("deliveryMethod");
  return <section className="pt-6" aria-labelledby="delivery-heading"><h2 id="delivery-heading" className="font-display text-3xl">Delivery and payment</h2><fieldset className="mt-5"><legend className="mb-3 text-sm font-medium">Delivery method</legend><Controller name="deliveryMethod" control={form.control} render={({ field }) => <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3"><DeliveryChoice value="standard" title="Standard" estimate="Usually 3–5 working days" price={shippingCharge(subtotal, "standard")} selected={selected === "standard"} /><DeliveryChoice value="express" title="Express" estimate="Usually 1–2 working days" price={shippingCharge(subtotal, "express")} selected={selected === "express"} /></RadioGroup>} /></fieldset><fieldset className="mt-7"><legend className="mb-3 text-sm font-medium">Payment method</legend><Controller name="paymentMethod" control={form.control} render={({ field }) => (<RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3">{PAYMENT_METHODS.map((m) => (<label key={m.id} htmlFor={`pay-${m.id}`} className="flex min-h-20 cursor-pointer items-center gap-3 border border-border bg-card p-4 has-[[data-state=checked]]:border-primary"><RadioGroupItem id={`pay-${m.id}`} value={m.id} /><span className="min-w-0 flex-1"><span className="block font-medium">{m.label}</span><span className="block text-sm text-muted-foreground">{m.description}</span></span></label>))}</RadioGroup>)} /><p className="mt-3 text-sm text-muted-foreground">Card and EasyPaisa use sandbox mode until live keys are set in .env.</p></fieldset><div className="mt-7"><label htmlFor="checkout-order-note" className="mb-2 block text-sm font-medium">Gift message or order note <span className="font-normal text-muted-foreground">(optional)</span></label><Textarea id="checkout-order-note" rows={3} maxLength={500} placeholder="Add a short note for this order" {...form.register("orderNote")} /></div></section>;
}

function DeliveryChoice({ value, title, estimate, price, selected }: { value: "standard" | "express"; title: string; estimate: string; price: number; selected: boolean }) {
  return <label htmlFor={`delivery-${value}`} className={`flex min-h-20 cursor-pointer items-center gap-3 border p-4 ${selected ? "border-primary bg-card" : "border-border bg-background"}`}><RadioGroupItem id={`delivery-${value}`} value={value} /><span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="text-sm text-muted-foreground">{estimate}</span></span><span className="shrink-0 text-sm font-medium tabular-nums">{price === 0 ? "Free" : formatPrice(price)}</span></label>;
}

function ReviewAndPlaceOrder({ form, setStep }: { form: UseFormReturn<CheckoutFormValues>; setStep: (step: 1 | 2 | 3) => void }) {
  const values = form.getValues();
  const address = values.shippingAddress;
  return <section className="pt-6" aria-labelledby="review-heading"><h2 id="review-heading" className="font-display text-3xl">Review and place order</h2><div className="mt-5 divide-y divide-border border-y border-border"><ReviewRow title="Contact" onEdit={() => { setStep(1); }}><p>{values.fullName}</p><p>{values.phone}</p>{values.email && <p>{values.email}</p>}</ReviewRow><ReviewRow title="Ship to" onEdit={() => setStep(1)}><p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</p><p>{address.city}, {address.province} {address.postalCode}</p></ReviewRow><ReviewRow title="Delivery" onEdit={() => setStep(2)}><p>{values.deliveryMethod === "express" ? "Express" : "Standard"}</p></ReviewRow><ReviewRow title="Payment" onEdit={() => setStep(2)}><p>{paymentLabel(values.paymentMethod)}</p></ReviewRow></div><div className="mt-6"><Controller name="termsAccepted" control={form.control} render={({ field }) => <div><label className="flex items-start gap-3 text-sm leading-relaxed"><Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} aria-describedby={form.getFieldState("termsAccepted").error ? "terms-error" : undefined} /><span>I agree to the order terms and returns policy.</span></label>{form.getFieldState("termsAccepted").error?.message && <p id="terms-error" className="mt-2 text-sm text-destructive">{form.getFieldState("termsAccepted").error?.message}</p>}</div>} /><details className="mt-3 text-sm"><summary className="min-h-11 cursor-pointer py-2 font-medium underline underline-offset-4">Read order and returns details</summary><p className="max-w-prose pb-3 text-muted-foreground">Cash on Delivery is collected when your books arrive. Unread books can be returned within 30 days. Delivery estimates may vary by location.</p></details></div></section>;
}

function ReviewRow({ title, children, onEdit }: { title: string; children: ReactNode; onEdit: () => void }) {
  return <div className="flex items-start justify-between gap-3 py-4 text-sm"><div className="min-w-0"><p className="mb-1 font-medium">{title}</p><div className="text-muted-foreground">{children}</div></div><Button type="button" variant="link" className="h-10 shrink-0 px-1" onClick={onEdit}>Edit</Button></div>;
}

function AddressFields({ form, prefix }: { form: UseFormReturn<CheckoutFormValues>; prefix: "shippingAddress" | "billingAddress" }) {
  const name = (field: "line1" | "line2" | "city" | "province" | "postalCode") => `${prefix}.${field}` as FieldPath<CheckoutFormValues>;
  const provinceName = name("province") as "shippingAddress.province" | "billingAddress.province";
  const provinceError = form.getFieldState(provinceName).error?.message;
  const provinceId = provinceName.replaceAll(".", "-");
  return <div className="mt-4 grid gap-4 sm:grid-cols-2"><TextField form={form} name={name("line1")} label="Address line 1" autoComplete="address-line1" /><TextField form={form} name={name("line2")} label="Address line 2 (optional)" autoComplete="address-line2" /><div className="min-w-0"><label className="mb-1.5 block text-sm font-medium">City</label><Controller name={name("city")} control={form.control} render={({ field, fieldState }) => <><Select value={String(field.value)} onValueChange={field.onChange}><SelectTrigger aria-label="City" aria-invalid={!!fieldState.error} className={`h-11 bg-background ${fieldState.error ? "border-destructive" : field.value ? "border-green-600" : ""}`}><SelectValue placeholder="Choose city" /></SelectTrigger><SelectContent className="max-h-60">{cities.filter((city) => cityProvince[city] === form.watch(name("province"))).map((city) => <SelectItem key={city} value={city}>{city}</SelectItem>)}</SelectContent></Select>{fieldState.error && <p className="mt-1 text-sm text-destructive">{fieldState.error.message}</p>}</>} /></div><div className="min-w-0"><label htmlFor={provinceId} className="mb-1.5 block text-sm font-medium">Province or territory</label><Controller name={provinceName} control={form.control} render={({ field }) => <Select value={String(field.value)} onValueChange={field.onChange}><SelectTrigger id={provinceId} className="h-11 bg-background" aria-invalid={!!provinceError} aria-describedby={provinceError ? `${provinceId}-error` : undefined}><SelectValue placeholder="Choose province" /></SelectTrigger><SelectContent>{provinces.map((province) => <SelectItem key={province} value={province}>{province}</SelectItem>)}</SelectContent></Select>} />{provinceError && <p id={`${provinceId}-error`} className="mt-1 text-sm text-destructive">{provinceError}</p>}</div><TextField form={form} name={name("postalCode")} label="Postal code" inputMode="numeric" autoComplete="postal-code" /></div>;
}

function TextField({
  form,
  name,
  label,
  type = "text",
  autoComplete,
  inputMode,
  list,
  placeholder,
}: {
  form: UseFormReturn<CheckoutFormValues>;
  name: FieldPath<CheckoutFormValues>;
  label: string;
  type?: string;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "tel" | "email";
  list?: string;
  placeholder?: string;
}) {
  const id = name.replaceAll(".", "-");
  const fieldState = form.getFieldState(name);
  const error = fieldState.error?.message;
  const value = form.watch(name);
  const hasValue = typeof value === "string" && value.trim().length > 0;
  const isValid = hasValue && !error && (fieldState.isDirty || fieldState.isTouched);

  const sanitize = (raw: string): string => {
    if (name === "fullName") return sanitizeNameInput(raw);
    if (name === "email") return sanitizeEmailInput(raw);
    if (name === "phone") return sanitizePhoneInput(raw);
    if (name === "shippingAddress.postalCode" || name === "billingAddress.postalCode") {
      return sanitizePostalCodeInput(raw);
    }
    return raw;
  };

  const { onChange: rhfOnChange, onBlur, ref, name: fieldName } = form.register(name);

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          list={list}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-11 bg-background pr-9 transition-colors ${
            error
              ? "border-destructive focus-visible:ring-destructive"
              : isValid
                ? "border-emerald-500 focus-visible:ring-emerald-500"
                : ""
          }`}
          name={fieldName}
          ref={ref}
          onBlur={onBlur}
          onChange={(e) => {
            const next = sanitize(e.target.value);
            e.target.value = next;
            rhfOnChange(e);
          }}
        />
        {isValid && (
          <span
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600"
            aria-hidden
          >
            <Check className="size-4" />
          </span>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function orderErrorMessage(error: string) {
  const messages: Record<string, string> = { PRICE_CHANGED: "A book price changed. Review the cart before placing your order.", STOCK_CHANGED: "A book’s availability changed. Review your cart and quantities.", ITEM_UNAVAILABLE: "One of the books is no longer available. Review your cart.", COUPON_INVALID: "That coupon code is not valid.", COUPON_EXPIRED: "That coupon has expired.", COUPON_MINIMUM_SPEND: "The order no longer meets that coupon’s minimum spend.", COUPON_LIMIT_REACHED: "That coupon has reached its use limit.", RATE_LIMITED: "Please wait a few minutes before trying again.", BOT_CHECK: "Please refresh checkout and try again.", SERVER_ERROR: "We couldn’t place that order. Your cart is saved; try again without creating a duplicate." };
  return messages[error] ?? "We couldn’t place that order. Your cart is saved; try again.";
}

function CheckoutSkeleton() {
  return <main className="container-page min-h-screen py-10" aria-label="Loading checkout" aria-busy="true"><div className="h-10 w-48 animate-pulse rounded bg-muted" /><div className="mt-8 h-20 animate-pulse rounded bg-muted/50" /><div className="mt-8 h-72 animate-pulse rounded bg-muted/50" /></main>;
}