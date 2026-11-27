import type { Metadata } from "next";
import { BrandsManager } from "./brands-manager";

export const metadata: Metadata = { title: "Thương hiệu" };

export default function AdminBrandsPage() {
  return <BrandsManager />;
}
