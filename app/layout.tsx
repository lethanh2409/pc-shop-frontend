import type { Metadata, Viewport } from "next";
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
import { BASE_OPEN_GRAPH, jsonLd } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site";
import "./globals.css";

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  // Resolves every relative URL in metadata (canonical, og:image) to an absolute one.
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: "PC Shop – Máy tính, linh kiện chính hãng",
    template: "%s | PC Shop",
  },
  description: SITE_DESCRIPTION,
  keywords: ["linh kiện máy tính", "build PC", "CPU", "VGA", "mainboard", "laptop", "PC gaming"],
  openGraph: { ...BASE_OPEN_GRAPH, title: SITE_NAME, description: SITE_DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#e11d48",
};

/** Organization + WebSite (with a sitelinks search box) for every page. */
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": absoluteUrl("/#organization"),
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/og-default.png"),
    },
    {
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: SITE_NAME,
      url: absoluteUrl("/"),
      inLanguage: "vi-VN",
      publisher: { "@id": absoluteUrl("/#organization") },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: absoluteUrl("/products?keyword={search_term_string}") },
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${beVietnam.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(SITE_JSON_LD) }} />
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
