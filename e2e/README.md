# E2E tests (Playwright)

A real Chromium clicks through the app the way a customer and an admin do, against the whole stack:
frontend + backend + MySQL (dev seed) + a fake LLM.

| Spec | Covers |
| --- | --- |
| `checkout.spec.ts` | search → product → cart (qty 2) → checkout with a new address → COD → order page, cart emptied |
| `builder.spec.ts` | budget recommender (gaming, 30 tr): every slot filled, compatible, total ≤ budget, open in builder |
| `compare.spec.ts` | add 2 GPUs to compare from the catalog → compare page shows both + spec rows |
| `chatbot.spec.ts` | chat widget → backend agent → mock LLM calls `search_products` → reply + product cards |
| `admin.spec.ts` | admin login → dashboard → products; wrong password; customer gets 403 on /admin |

## Run locally

```bash
# 1. Start the stack (needs Docker). BACKEND_DIR = pc-shop-backend folder of your backend checkout,
#    relative to e2e/. Default is ../backend/pc-shop-backend (the CI layout).
BACKEND_DIR=../../PC-shop/pc-shop-backend npm run e2e:stack

# 2. Run the tests (first time: npx playwright install chromium)
npm run e2e            # headless
npm run e2e:ui         # Playwright UI: watch each step, time-travel through the DOM

npx playwright show-report   # HTML report with traces of failed tests
npm run e2e:stack:down
```

MySQL runs on tmpfs, so every `e2e:stack` starts from a fresh seeded database.
Seed accounts: `admin` / `customer`, password `Password@123`.

## The fake LLM (`mock-llm/server.mjs`)

The backend talks to any OpenAI-compatible API (`CHAT_BASE_URL`). In E2E it points at this ~60-line
Node server: turn 1 answers with a `search_products` tool call using the user's text as the keyword,
turn 2 (after the tool result) answers `[mock] Mình tìm thấy N sản phẩm…`. So the test covers the
real agent loop and the real tool code against the real database, without an API key, cost or
flaky model output. `/embeddings` returns 404, so the policy search uses its keyword fallback.

## CI

`.github/workflows/e2e.yml` checks out the backend repo next to this one, runs
`docker compose -f e2e/docker-compose.yml up --build --wait`, then Playwright. The report
(traces, screenshots, videos of failures) is uploaded as the `playwright-report` artifact.
Needs secret `BACKEND_REPO_TOKEN` (read access to the private backend repo); variable
`E2E_BACKEND_REF` picks the backend branch (default `main`).
