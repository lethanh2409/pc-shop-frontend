import type { NextConfig } from "next";

// Backend Spring Boot. Requests from the browser go to /api/* on this app and are
// proxied there, so the backend needs no CORS config.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:2409";

const nextConfig: NextConfig = {
  // Docker: `next build` copies only the files the server needs into .next/standalone
  // (a ~150 MB image instead of shipping all of node_modules)
  output: "standalone",
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  images: {
    // Cloudinary resizes product photos on its CDN; see lib/image-loader.ts.
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
  },
  partialPrefetching: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
