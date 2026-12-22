"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { bannerApi, isSafeLink } from "@/lib/account";
import type { Banner } from "@/lib/account";
import { useAsync } from "@/lib/use-async";
import { RemoteImage } from "./ui";

/** Homepage carousel of ACTIVE banners; renders nothing when there are none. */
export function BannerCarousel() {
  const { data } = useAsync("banners", () => bannerApi.active());
  const banners = data ?? [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (banners.length < 2 || paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length, paused]);

  if (!banners.length) return null;
  const current = index % banners.length;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Khuyến mãi"
      className="relative overflow-hidden rounded-2xl bg-ink"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex transition-transform duration-500" style={{ transform: `translateX(-${current * 100}%)` }}>
        {banners.map((b, i) => (
          <div key={b.id} className="w-full shrink-0" aria-hidden={i !== current}>
            <BannerSlide banner={b} focusable={i === current} first={i === 0} />
          </div>
        ))}
      </div>
      {banners.length > 1 && (
        <>
          <button
            onClick={() => setIndex((current - 1 + banners.length) % banners.length)}
            aria-label="Banner trước"
            className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-xl text-white hover:bg-black/60"
          >
            ‹
          </button>
          <button
            onClick={() => setIndex((current + 1) % banners.length)}
            aria-label="Banner sau"
            className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-xl text-white hover:bg-black/60"
          >
            ›
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                onClick={() => setIndex(i)}
                aria-label={`Banner ${i + 1}`}
                aria-current={i === current}
                className={`h-2 rounded-full transition-all ${i === current ? "w-6 bg-white" : "w-2 bg-white/50"}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function BannerSlide({ banner: b, focusable, first }: { banner: Banner; focusable: boolean; first: boolean }) {
  const img = (
    <RemoteImage
      src={b.image}
      alt={b.title}
      sizes="(min-width: 1280px) 1248px, 100vw"
      priority={first}
      className="aspect-[3/1] w-full !object-cover"
    />
  );
  if (!b.link || !isSafeLink(b.link)) return img;
  const tab = focusable ? undefined : -1;
  return b.link.startsWith("/") ? (
    <Link href={b.link} tabIndex={tab} aria-label={b.title}>
      {img}
    </Link>
  ) : (
    <a href={b.link} target="_blank" rel="noopener noreferrer" tabIndex={tab} aria-label={b.title}>
      {img}
    </a>
  );
}
