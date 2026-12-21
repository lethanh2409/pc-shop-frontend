import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { StockAlertsView } from "./stock-alerts-view";

export const metadata: Metadata = { title: "Chờ hàng về" };

export default function StockAlertsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <RequireAuth>
        <StockAlertsView />
      </RequireAuth>
    </div>
  );
}
