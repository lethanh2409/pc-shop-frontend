# PC Shop: Frontend

[![CI](https://github.com/lethanh2409/pc-shop-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/lethanh2409/pc-shop-frontend/actions/workflows/ci.yml)
[![CD](https://github.com/lethanh2409/pc-shop-frontend/actions/workflows/cd.yml/badge.svg)](https://github.com/lethanh2409/pc-shop-frontend/actions/workflows/cd.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-38BDF8)

Storefront and admin back office for **PC Shop**, a portfolio e-commerce site that sells PCs, PC parts
and accessories (Vietnamese UI). Customers can build a PC part by part with live compatibility
checks, get a complete build recommended for their budget, compare products, pay with VNPay or MoMo
and ask an AI assistant; admins run the shop from a dashboard.

- **Backend:** [PC-shop](https://github.com/lethanh2409/PC-shop) (Spring Boot 4.1, Java 21, MySQL)
- **Live demo:** coming soon

![Home page](docs/images/home.jpg)

## Features

**Shopping**
- Home with banners, flash sales, best sellers and trending products
- Catalog with category tree, brand and price filters, keyword search, pagination
- Product page: gallery, specs, reviews with photos, related and "bought together" products
- Product compare: up to 4 products side by side, "only show differences", cheapest highlighted *(PR #3)*
- Cart, coupons, saved addresses, checkout with COD, VNPay or MoMo, payment result pages
- Orders: history, detail with a status progress bar, cancel, review after delivery
- Returns and warranty: from a completed order, request a refund (within 7 days), an exchange (30 days)
  or a repair (36 months) with photos, follow its status, cancel it until the shop receives the goods
- Wishlist (the backend emails you when a wishlisted product drops in price)
- AI chat widget: ask for parts or a build in plain Vietnamese, answers link to real products *(PR #2)*

**PC builder**
- Build slot by slot (CPU, mainboard, RAM, GPU, storage, PSU, case, cooler) with only compatible
  candidates offered and live compatibility and wattage status
- Budget recommender: choose a use case (gaming, office, workstation) and a budget, get a full
  compatible build with the budget split per part, then open it in the builder or add it to the cart
- Works for guests (kept locally) and logged-in users (saved builds)

**Account and admin**
- Register, email verification, login, forgot / reset password, profile and password change
- Admin dashboard: revenue chart by day or month, order status breakdown, top products, revenue by
  category, low stock alerts
- Admin CRUD for products (with direct image upload to Cloudinary), categories, brands, banners,
  coupons, flash sales, compatibility rules; orders with filters and status updates; inventory with
  stock history; users (ban / unban)
- Returns: approve or reject with a message to the customer, receive the goods, then complete with the
  quantities to restock and the refund amount; a list of VNPay and MoMo refunds still to be paid by hand

## Screenshots

| Budget recommender | PC builder |
|---|---|
| ![Budget recommender](docs/images/build-recommend.jpg) | ![PC builder](docs/images/build.jpg) |

| Products | Product detail |
|---|---|
| ![Products](docs/images/products.jpg) | ![Product detail](docs/images/product-detail.jpg) |

| Compare | Checkout |
|---|---|
| ![Compare](docs/images/compare.jpg) | ![Checkout](docs/images/checkout.jpg) |

| Admin dashboard | Admin orders |
|---|---|
| ![Admin dashboard](docs/images/admin-dashboard.jpg) | ![Admin orders](docs/images/admin-orders.jpg) |

| Return request | Admin return handling |
|---|---|
| ![Return request](docs/images/return-detail.jpg) | ![Admin return handling](docs/images/admin-return.jpg) |

<details>
<summary>More screenshots</summary>

| Cart | Order detail |
|---|---|
| ![Cart](docs/images/cart.jpg) | ![Order detail](docs/images/order-detail.jpg) |

| Flash sale | Admin compatibility rules |
|---|---|
| ![Flash sale](docs/images/flash-sale.jpg) | ![Compatibility rules](docs/images/admin-rules.jpg) |

</details>

## Architecture

![Architecture](docs/images/architecture.png)

- **Next.js App Router**: each route is a small server component that sets page metadata (titles,
  descriptions) and renders a client component with the interactive UI and loading skeletons.
- **Same-origin API**: the browser calls `/api/*` on this app and Next.js rewrites it to the Spring Boot
  backend (`BACKEND_URL`), so there is no CORS setup and one domain in production.
- **Auth**: JWT access token + refresh token; `lib/api.ts` refreshes the access token transparently on a
  401 and retries the request once.
- **State**: React context for auth, cart, wishlist and compare list; no state library needed.
- **No UI or chart library**: components and the dashboard's SVG charts are hand-written with
  Tailwind CSS 4, so the only runtime dependencies are Next.js and React.

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Tests *(PR #3)* | Vitest, Testing Library, jsdom |
| Quality | ESLint (`eslint-config-next`), `tsc` type check |
| DevOps *(PR #2)* | Docker (standalone output), GitHub Actions CI (lint, type check, build) and CD to GHCR |

## Run locally

Requirements: Node.js 20+ and the [backend](https://github.com/lethanh2409/PC-shop#run-locally)
running on `http://localhost:2409`.

```bash
npm install
npm run dev              # http://localhost:3000
```

Point to another backend with `BACKEND_URL=https://... npm run dev`. With the backend's `dev` profile you
can log in as `admin` or `customer` (password `Password@123`).

| Script | What it does |
|---|---|
| `npm run dev` | dev server with hot reload |
| `npm run build` / `npm start` | production build / serve it |
| `npm run lint` | ESLint |
| `npm test` | unit and component tests (Vitest, PR #3) |

## Project structure

```
app/            routes (App Router): products, build, cart, checkout, orders, returns, account, (auth), admin, ...
components/     shared UI: header, product card, reviews, builder/, online payment, ...
lib/            API client and auth, typed endpoint helpers, React contexts (cart, wishlist, ...)
public/         static assets
```

## Deployment

Built as a Docker image by GitHub Actions and run with the backend and MySQL behind Caddy (automatic
HTTPS) on a free Oracle Cloud VM. See the backend's deployment guide (`deploy/DEPLOYMENT.md`).
