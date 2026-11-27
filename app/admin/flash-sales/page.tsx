import type { Metadata } from "next";
import { FlashSalesManager } from "./flash-sales-manager";

export const metadata: Metadata = { title: "Flash sale" };

export default function AdminFlashSalesPage() {
  return <FlashSalesManager />;
}
