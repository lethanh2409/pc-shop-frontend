import type { Metadata } from "next";
import { CategoriesManager } from "./categories-manager";

export const metadata: Metadata = { title: "Danh mục" };

export default function AdminCategoriesPage() {
  return <CategoriesManager />;
}
