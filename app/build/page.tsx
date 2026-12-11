import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { BuildHome } from "./build-home";

export const metadata: Metadata = pageMetadata({
  title: "Xây dựng cấu hình PC",
  description: "Tự chọn CPU, mainboard, RAM, VGA… và kiểm tra tương thích tức thì.",
  path: "/build",
});

export default function BuildPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <BuildHome />
    </div>
  );
}
