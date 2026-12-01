"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Spinner } from "@/components/ui";
import { LocalBuilder } from "./local-builder";
import { MyBuilds } from "./my-builds";

export function BuildHome() {
  const { status } = useAuth();
  if (status === "loading") {
    return (
      <div className="grid min-h-[50vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  return status === "authenticated" ? <MyBuilds /> : <LocalBuilder />;
}

export function BuilderIntro({ title, subtitle, showRecommendLink = true }: { title: string; subtitle: string; showRecommendLink?: boolean }) {
  return (
    <div className="mb-6 overflow-hidden rounded-2xl bg-ink p-6 text-white sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-1 max-w-2xl text-white/70">{subtitle}</p>
      {showRecommendLink && (
        <Link
          href="/build/recommend"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold transition hover:bg-primary-hover"
        >
          Chưa biết chọn gì? Gợi ý theo ngân sách →
        </Link>
      )}
    </div>
  );
}
