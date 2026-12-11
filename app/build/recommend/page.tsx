import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { RecommendBuilder } from "./recommend-builder";

export const metadata: Metadata = pageMetadata({
  title: "Gợi ý cấu hình PC theo ngân sách",
  description: "Nhập ngân sách và nhu cầu (gaming, văn phòng, đồ hoạ): hệ thống chọn đủ bộ linh kiện tương thích cho bạn.",
  path: "/build/recommend",
});

export default function RecommendPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <RecommendBuilder />
    </div>
  );
}
