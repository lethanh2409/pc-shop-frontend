import type { Metadata } from "next";
import { PaymentReturn } from "@/components/payment-return";

export const metadata: Metadata = { title: "Kết quả thanh toán", robots: { index: false } };

export default function VnpayReturnPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <PaymentReturn method="VNPAY" />
    </div>
  );
}
