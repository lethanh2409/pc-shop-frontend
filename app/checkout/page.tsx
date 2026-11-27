import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Thanh toán" };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <RequireAuth>
        <CheckoutForm />
      </RequireAuth>
    </div>
  );
}
