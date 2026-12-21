import type { Metadata } from "next";
import { EmailsManager } from "./emails-manager";

export const metadata: Metadata = { title: "Email" };

export default function AdminEmailsPage() {
  return <EmailsManager />;
}
