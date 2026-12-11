import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Unit and component tests (Vitest + Testing Library). Next.js is not involved: components are
// rendered by React into jsdom, a browser DOM simulated in Node, so the suite runs in seconds.
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Same "@/..." imports as tsconfig.json
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
  },
});
