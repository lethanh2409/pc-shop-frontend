// Every backend response (except 204): { success, message, data }
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export type Role = string | { roleName?: string; name?: string };

export interface User {
  id?: number;
  username: string;
  email?: string;
  fullName?: string | null;
  phone?: string | null;
  status?: string;
  emailVerified?: boolean;
  roles?: Role[];
  createdAt?: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  fullName?: string;
  phone?: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface Brand {
  id: number;
  brandName: string;
  image?: string | null;
  status?: string;
}

export interface Category {
  id: number;
  parentId?: number | null;
  categoryName: string;
  componentSlot?: string | null;
  description?: string | null;
  image?: string | null;
  status?: string;
}

export function isAdmin(user: User | null): boolean {
  return roleNames(user).some((r) => r.toUpperCase().replace(/^ROLE_/, "") === "ADMIN");
}

export function roleNames(user: User | null): string[] {
  if (!user?.roles) return [];
  return user.roles
    .map((r) => (typeof r === "string" ? r : (r.roleName ?? r.name ?? "")))
    .filter(Boolean);
}
