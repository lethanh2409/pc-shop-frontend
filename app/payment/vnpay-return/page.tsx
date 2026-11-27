import type { Metadata } from "next";
import { VnpayReturn } from "./vnpay-return";

export const metadata: Metadata = { title: "Kết quả thanh toán", robots: { index: false } };

export default function VnpayReturnPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <VnpayReturn />
    </div>
  );
}
