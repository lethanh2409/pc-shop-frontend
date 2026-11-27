import type { Metadata } from "next";
import { CouponsManager } from "./coupons-manager";

export const metadata: Metadata = { title: "Mã giảm giá" };

export default function AdminCouponsPage() {
  return <CouponsManager />;
}
