"use client";

import { useParams } from "next/navigation";

import { OrderConfirmation } from "@/components/order/OrderConfirmation";

export default function OrderConfirmationPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = params.orderNumber;
  return <OrderConfirmation orderNumber={orderNumber} />;
}