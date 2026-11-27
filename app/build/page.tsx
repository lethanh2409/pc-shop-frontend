import type { Metadata } from "next";
import { BuildHome } from "./build-home";

export const metadata: Metadata = {
  title: "Xây dựng cấu hình PC",
  description: "Tự chọn CPU, mainboard, RAM, VGA… và kiểm tra tương thích tức thì.",
};

export default function BuildPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <BuildHome />
    </div>
  );
}
