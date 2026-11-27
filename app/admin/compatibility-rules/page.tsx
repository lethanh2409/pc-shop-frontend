import type { Metadata } from "next";
import { RulesManager } from "./rules-manager";

export const metadata: Metadata = { title: "Luật tương thích" };

export default function CompatibilityRulesPage() {
  return <RulesManager />;
}
