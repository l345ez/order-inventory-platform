import { apiRequest } from "./client";
import type { Product, ProductListResponse } from "../types";

export interface CatalogQuery {
  search?: string;
  category?: string;
  sort?: string;
  page?: number;
  per_page?: number;
}

export function fetchProducts(query: CatalogQuery = {}): Promise<ProductListResponse> {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.category && query.category !== "All") params.set("category", query.category);
  if (query.sort) params.set("sort", query.sort);
  if (query.page) params.set("page", String(query.page));
  if (query.per_page) params.set("per_page", String(query.per_page));
  const qs = params.toString();
  return apiRequest<ProductListResponse>(`/api/products${qs ? `?${qs}` : ""}`, { auth: false });
}

export function fetchProductDetail(productId: number): Promise<{ product: Product }> {
  return apiRequest<{ product: Product }>(`/api/products/${productId}`, { auth: false });
}
