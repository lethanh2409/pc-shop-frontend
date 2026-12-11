import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { Suspense } from "react";
import { AuthProvider } from "@/lib/auth-context";
import { CartProvider } from "@/lib/cart-context";
import { WishlistProvider } from "@/lib/wishlist-context";
import { CompareProvider } from "@/lib/compare-context";
import { Header } from "@/components/header";
import { EmailVerifyBanner } from "@/components/email-verify-banner";
import { Footer } from "@/components/footer";
import { ChatWidget } from "@/components/chat-widget";
import { CompareBar } from "@/components/compare-bar";
import "./globals.css";

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "PC Shop – Máy tính, linh kiện chính hãng",
    template: "%s | PC Shop",
  },
  description: "PC Shop: máy tính, linh kiện và phụ kiện chính hãng, giá tốt.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${beVietnam.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <CompareProvider>
                <Header />
                <Suspense fallback={null}>
                  <EmailVerifyBanner />
                </Suspense>
                <main className="flex-1">{children}</main>
                <Footer />
                {/* usePathname() is a runtime value: Suspense lets the rest of the page prerender */}
                <Suspense fallback={null}>
                  <CompareBar />
                </Suspense>
                <ChatWidget />
              </CompareProvider>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
