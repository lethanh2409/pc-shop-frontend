import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { AddressBook } from "./address-book";

export const metadata: Metadata = { title: "Sổ địa chỉ" };

export default function AddressesPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <RequireAuth>
        <AddressBook />
      </RequireAuth>
    </div>
  );
}
