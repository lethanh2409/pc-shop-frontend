import type { Metadata } from "next";
import { RefundsManager } from "./refunds-manager";

export const metadata: Metadata = { title: "Hoàn tiền" };

export default function AdminRefundsPage() {
  return <RefundsManager />;
}
