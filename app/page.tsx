import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { SITE_DESCRIPTION } from "@/lib/site";
import Link from "next/link";
import type { ReactNode } from "react";
import { BannerCarousel } from "@/components/banner-carousel";
import { BrandGrid, CategoryGrid, NewProducts } from "@/components/catalog";
import { BestSellersSection, TrendingSection } from "@/components/recommendations";
import { FlashSaleSection } from "@/components/flash-sale";

export const metadata: Metadata = pageMetadata({
  description: SITE_DESCRIPTION,
  path: "/",
});

export default function Home() {
  return (
    <>
      <Hero />
      <div className="mx-auto max-w-7xl space-y-14 px-4 pt-10">
        <BannerCarousel />
        <FlashSaleSection />
        <Perks />
        <TrendingSection />
        <Section id="categories" title="Danh mục sản phẩm" subtitle="Linh kiện và thiết bị cho mọi cấu hình">
          <CategoryGrid />
        </Section>
        <BestSellersSection />
        <Section
          id="new"
          title="Sản phẩm mới"
          subtitle="Vừa cập bến PC Shop"
          action={
            <Link href="/products" className="text-sm font-semibold text-primary hover:underline">
              Xem tất cả →
            </Link>
          }
        >
          <NewProducts />
        </Section>
        <Section id="brands" title="Thương hiệu nổi bật" subtitle="Hàng chính hãng từ các nhà sản xuất hàng đầu">
          <BrandGrid />
        </Section>
      </div>
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-ink text-white">
      <div
        aria-hidden
        className="absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(600px circle at 85% 20%, rgba(225,29,72,.45), transparent 60%), radial-gradient(500px circle at 10% 90%, rgba(59,130,246,.30), transparent 60%)",
        }}
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <span className="inline-block rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
            Build PC theo yêu cầu · Lắp ráp miễn phí
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Cỗ máy mơ ước của bạn,
            <br />
            <span className="text-primary">bắt đầu từ đây.</span>
          </h1>
          <p className="mt-4 max-w-lg text-lg text-white/70">
            CPU, VGA, mainboard, RAM, SSD và hàng nghìn linh kiện chính hãng. Tư vấn cấu hình tận tâm cho gaming,
            đồ hoạ và văn phòng.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/products"
              className="rounded-lg bg-primary px-6 py-3 font-semibold transition hover:bg-primary-hover"
            >
              Mua sắm ngay
            </Link>
            <Link
              href="/build"
              className="rounded-lg border border-white/25 px-6 py-3 font-semibold transition hover:bg-white/10"
            >
              Tự build PC
            </Link>
            <Link
              href="/build/recommend"
              className="rounded-lg border border-white/25 px-6 py-3 font-semibold transition hover:bg-white/10"
            >
              Gợi ý theo ngân sách
            </Link>
          </div>
        </div>
        <PcIllustration />
      </div>
    </section>
  );
}

function PcIllustration() {
  return (
    <svg viewBox="0 0 400 300" className="mx-auto hidden w-full max-w-md md:block" aria-hidden>
      <defs>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e293b" />
          <stop offset="1" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="rgb" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f43f5e" />
          <stop offset=".5" stopColor="#a855f7" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      {/* case */}
      <rect x="230" y="40" width="130" height="230" rx="14" fill="url(#glass)" stroke="#334155" strokeWidth="2" />
      <rect x="244" y="56" width="102" height="150" rx="8" fill="#0b1120" stroke="url(#rgb)" strokeWidth="2" />
      <circle cx="295" cy="100" r="26" fill="none" stroke="url(#rgb)" strokeWidth="3" />
      <circle cx="295" cy="100" r="8" fill="#334155" />
      <circle cx="295" cy="165" r="22" fill="none" stroke="url(#rgb)" strokeWidth="3" />
      <circle cx="295" cy="165" r="7" fill="#334155" />
      <rect x="252" y="222" width="86" height="6" rx="3" fill="url(#rgb)" />
      <circle cx="345" cy="252" r="5" fill="#f43f5e" />
      {/* monitor */}
      <rect x="20" y="60" width="190" height="125" rx="10" fill="url(#glass)" stroke="#334155" strokeWidth="2" />
      <rect x="32" y="72" width="166" height="101" rx="4" fill="#0b1120" />
      <path d="M44 150l30-30 22 18 34-40 30 26 26-20" fill="none" stroke="url(#rgb)" strokeWidth="3" strokeLinejoin="round" />
      <rect x="100" y="185" width="30" height="34" fill="#1e293b" />
      <rect x="70" y="219" width="90" height="8" rx="4" fill="#334155" />
      {/* keyboard */}
      <rect x="30" y="245" width="180" height="24" rx="6" fill="#1e293b" stroke="url(#rgb)" strokeWidth="1.5" />
    </svg>
  );
}

const PERKS = [
  { title: "Hàng chính hãng", desc: "Bảo hành tại hãng, đầy đủ hoá đơn", icon: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z" },
  { title: "Giao hàng nhanh", desc: "Miễn phí đơn từ 5 triệu", icon: "M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01" },
  { title: "Lắp ráp miễn phí", desc: "Cài đặt, test máy trước khi giao", icon: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" },
  { title: "Đổi trả 7 ngày", desc: "Lỗi là đổi, không rườm rà", icon: "M4 4v6h6M20 20v-6h-6M5.5 15a7 7 0 0 0 12.4 2M18.5 9A7 7 0 0 0 6.1 7" },
];

function Perks() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {PERKS.map((p) => (
        <div key={p.title} className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={p.icon} />
            </svg>
          </span>
          <div>
            <p className="font-semibold">{p.title}</p>
            <p className="text-sm text-muted">{p.desc}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function Section({
  id,
  title,
  subtitle,
  action,
  children,
}: {
  id: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
          <p className="text-muted">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
