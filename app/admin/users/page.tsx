import type { Metadata } from "next";
import { UsersManager } from "./users-manager";

export const metadata: Metadata = { title: "Người dùng" };

export default function AdminUsersPage() {
  return <UsersManager />;
}
