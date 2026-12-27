import { apiRequest } from "./client";
import type { Order, Review } from "../types";

export function placeOrder(payload: {
  items: Array<{ product_id: number; quantity: number }>;
  shipping_note?: string;
}): Promise<{ order: Order }> {
  return apiRequest<{ order: Order }>("/api/orders", {
    method: "POST",
    body: payload,
  });
}

export function fetchMyOrders(): Promise<{ orders: Order[] }> {
  return apiRequest<{ orders: Order[] }>("/api/orders/me");
}

export function submitProductReview(payload: {
  product_id: number;
  order_id?: number;
  rating: number;
  comment: string;
}): Promise<{ review: Review; created: boolean }> {
  return apiRequest<{ review: Review; created: boolean }>("/api/reviews", {
    method: "POST",
    body: payload,
  });
}
