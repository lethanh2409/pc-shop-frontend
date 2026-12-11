"use client";

import type { ImageLoaderProps } from "next/image";

const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;

/**
 * next/image loader (next.config.ts → images.loaderFile).
 *
 * Product photos live on Cloudinary, which can resize and re-encode on its CDN.
 * So instead of running the Next.js optimizer on our small VM, we ask
 * Cloudinary for the exact width the browser picked from `srcset`:
 *   .../image/upload/v1/pc.jpg → .../image/upload/f_auto,q_auto,c_limit,w_384/v1/pc.jpg
 * f_auto serves AVIF/WebP when the browser supports it, q_auto picks the
 * quality, c_limit never upscales. Any other URL is returned untouched.
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  const m = CLOUDINARY_UPLOAD.exec(src);
  if (!m) return src;
  const q = quality ? `q_${quality}` : "q_auto";
  return `${m[1]}f_auto,${q},c_limit,w_${width}/${m[2]}`;
}
