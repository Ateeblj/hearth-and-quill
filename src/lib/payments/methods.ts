import type { PaymentMethodCode } from "./types";

export const PAYMENT_METHODS: Array<{
  id: PaymentMethodCode;
  label: string;
  description: string;
  enabled: boolean;
}> = [
  {
    id: "cod",
    label: "Cash on Delivery",
    description: "Pay in cash when your parcel arrives. Available across Pakistan.",
    enabled: true,
  },
  {
    id: "easypaisa",
    label: "EasyPaisa",
    description: "Pay with your EasyPaisa mobile account or wallet.",
    enabled: true,
  },
  {
    id: "stripe",
    label: "Card (Visa / Mastercard)",
    description: "Secure card payment powered by Stripe.",
    enabled: true,
  },
];
