import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { AccountSettings } from "./account-settings";

export const metadata: Metadata = { title: "Cài đặt tài khoản" };

export default function AccountSettingsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <RequireAuth>
        <AccountSettings />
      </RequireAuth>
    </div>
  );
}
