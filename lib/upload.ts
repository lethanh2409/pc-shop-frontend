import { api, ApiError } from "./api";

export type UploadPurpose = "PRODUCT" | "BRAND" | "CATEGORY" | "BANNER" | "REVIEW" | "RETURN";

/** Customers cannot fix the server or find an image URL it accepts: they only hear that photos are optional. */
export const isCustomerUpload = (purpose: UploadPurpose) => purpose === "REVIEW" || purpose === "RETURN";

interface Signature {
  uploadUrl: string;
  apiKey: string;
  timestamp: number | string;
  folder: string;
  allowedFormats: string;
  signature: string;
}

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
export const ACCEPT_ATTR = ACCEPT.join(",");

/**
 * Two-step upload: the backend signs the parameters, then the browser posts the
 * file straight to Cloudinary (no shop Authorization header). Returns secure_url.
 */
export async function uploadImage(file: File, purpose: UploadPurpose): Promise<string> {
  if (!ACCEPT.includes(file.type)) throw new Error("Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.");
  if (file.size > MAX_BYTES) throw new Error("Ảnh tối đa 10 MB.");

  let sig: Signature;
  try {
    sig = await api<Signature>("/uploads/signatures", { method: "POST", body: { purpose }, auth: true });
  } catch (err) {
    if (err instanceof ApiError && err.status === 503)
      throw new Error(
        isCustomerUpload(purpose)
          ? "Shop tạm thời chưa nhận được ảnh. Bạn vẫn gửi được mà không cần ảnh."
          : "Máy chủ chưa cấu hình upload ảnh (Cloudinary). Hãy dán URL ảnh Cloudinary thay thế.",
      );
    throw err;
  }

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("folder", sig.folder);
  form.append("allowed_formats", sig.allowedFormats);
  form.append("signature", sig.signature);

  let res: Response;
  try {
    res = await fetch(sig.uploadUrl, { method: "POST", body: form });
  } catch {
    throw new Error("Không tải ảnh lên được. Kiểm tra kết nối mạng.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.secure_url) throw new Error(body?.error?.message ?? "Tải ảnh lên thất bại.");
  return body.secure_url as string;
}
