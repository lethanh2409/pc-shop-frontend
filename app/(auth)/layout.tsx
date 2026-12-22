import type { Metadata } from "next";

// Login, register, password reset: useful pages, but not search results.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto grid max-w-5xl items-stretch gap-0 px-4 py-10 md:grid-cols-2 md:py-16">
      <aside className="relative hidden overflow-hidden rounded-l-2xl bg-ink p-10 text-white md:flex md:flex-col md:justify-between">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(420px circle at 100% 0%, rgba(225,29,72,.45), transparent 60%), radial-gradient(380px circle at 0% 100%, rgba(59,130,246,.30), transparent 60%)",
          }}
        />
        <div className="relative">
          <h2 className="text-3xl font-extrabold leading-tight">
            Chào mừng đến với <span className="text-primary">PC Shop</span>
          </h2>
          <p className="mt-3 text-white/70">
            Đăng nhập để theo dõi đơn hàng, lưu cấu hình build PC và nhận ưu đãi dành riêng cho thành viên.
          </p>
        </div>
        <ul className="relative space-y-3 text-sm text-white/80">
          {["Linh kiện chính hãng, bảo hành tại hãng", "Tư vấn cấu hình miễn phí", "Ưu đãi riêng cho thành viên"].map(
            (t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-[11px]">✓</span>
                {t}
              </li>
            ),
          )}
        </ul>
      </aside>
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-10 md:rounded-l-none md:border-l-0">
        {children}
      </div>
    </div>
  );
}
