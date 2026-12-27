import { apiRequest } from "./client";
import type {
  AdminDashboardResponse,
  Order,
  OrderStatus,
  Product,
  ProductListResponse,
  User,
} from "../types";

export function fetchAdminDashboard(): Promise<AdminDashboardResponse> {
  return apiRequest<AdminDashboardResponse>("/api/admin/dashboard");
}

export function fetchAdminProducts(search = ""): Promise<ProductListResponse> {
  const qs = search ? `?per_page=50&search=${encodeURIComponent(search)}` : "?per_page=50";
  return apiRequest<ProductListResponse>(`/api/admin/products${qs}`);
}

export function createAdminProduct(payload: {
  sku: string;
  name: string;
  category: string;
  description: string;
  price: number;
  stock_quantity: number;
  image_url: string;
  is_active: boolean;
}): Promise<{ product: Product }> {
  return apiRequest<{ product: Product }>("/api/admin/products", {
    method: "POST",
    body: payload,
  });
}

export function updateAdminProduct(
  productId: number,
  payload: Partial<{
    sku: string;
    name: string;
    category: string;
    description: string;
    price: number;
    stock_quantity: number;
    image_url: string;
    is_active: boolean;
  }>
): Promise<{ product: Product }> {
  return apiRequest<{ product: Product }>(`/api/admin/products/${productId}`, {
    method: "PATCH",
    body: payload,
  });
}

export function fetchAdminOrders(status = ""): Promise<{ orders: Order[] }> {
  const qs = status && status !== "All" ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest<{ orders: Order[] }>(`/api/admin/orders${qs}`);
}

export function updateAdminOrderStatus(
  orderId: number,
  status: OrderStatus
): Promise<{ order: Order }> {
  return apiRequest<{ order: Order }>(`/api/admin/orders/${orderId}/status`, {
    method: "PATCH",
    body: { status },
  });
}

export function resetAdminDemoData(): Promise<{
  message: string;
  seeded: Record<string, number>;
  access_token: string;
  user: User;
}> {
  return apiRequest("/api/admin/demo/reset", { method: "POST" });
}
