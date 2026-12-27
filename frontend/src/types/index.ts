export type UserRole = "customer" | "admin";

export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  created_at: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export interface Review {
  id: number;
  user_id: number;
  username: string;
  product_id: number;
  product_name: string;
  order_id: number | null;
  rating: number;
  comment: string;
  created_at: string | null;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  description: string;
  price: number;
  stock_quantity: number;
  stock_status: StockStatus;
  image_url: string;
  is_active: boolean;
  avg_rating: number | null;
  review_count: number;
  created_at: string | null;
  updated_at: string | null;
  reviews?: Review[];
}

export interface CategoryCount {
  name: string;
  count: number;
}

export interface Pagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface ProductListResponse {
  items: Product[];
  categories: CategoryCount[];
  pagination: Pagination;
}

export type OrderStatus = "Pending" | "Preparing" | "Completed";

export interface OrderItem {
  id: number;
  product_id: number;
  product_name: string;
  product_sku: string;
  image_url: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
  has_reviewed?: boolean;
}

export interface OrderCustomer {
  id: number;
  username: string;
  email: string;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  status: OrderStatus;
  total_amount: number;
  shipping_note: string;
  created_at: string | null;
  updated_at: string | null;
  items: OrderItem[];
  customer?: OrderCustomer;
}

export interface AdminKPIs {
  total_orders: number;
  total_revenue: number;
  low_stock_alerts: number;
  low_stock_count: number;
  out_of_stock_count: number;
  active_products: number;
  total_products: number;
  total_units: number;
  pending_orders: number;
  preparing_orders: number;
  completed_orders: number;
}

export interface ActivityDay {
  date: string;
  label: string;
  orders: number;
  revenue: number;
  level: number;
}

export interface AdminDashboardResponse {
  kpis: AdminKPIs;
  activity_14d: ActivityDay[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}
