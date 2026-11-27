import type { Metadata } from "next";
import { FlashSalePage } from "@/components/flash-sale";

export const metadata: Metadata = {
  title: "Flash Sale",
  description: "Săn deal linh kiện PC giá sốc theo khung giờ, số lượng có hạn.",
};

export default function FlashSaleRoute() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold uppercase italic tracking-tight text-primary">
          <span aria-hidden>⚡</span> Flash Sale
        </h1>
        <p className="text-muted">Giá sốc theo khung giờ, số suất có hạn — hết suất là về giá thường.</p>
      </div>
      <FlashSalePage />
    </div>
  );
}
