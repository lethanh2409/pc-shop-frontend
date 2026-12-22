// Adds DOM matchers such as toBeInTheDocument() / toHaveTextContent() to expect()
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Unmount what each test rendered, so the next test starts from an empty document
afterEach(() => cleanup());
