import type { Metadata } from "next";
import { BannersManager } from "./banners-manager";

export const metadata: Metadata = { title: "Banner" };

export default function AdminBannersPage() {
  return <BannersManager />;
}
