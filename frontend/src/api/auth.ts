import { apiRequest } from "./client";
import type { AuthResponse, User, UserRole } from "../types";

export function registerAccount(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: payload,
    auth: false,
  });
}

export function loginAccount(payload: {
  identifier: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: payload,
    auth: false,
  });
}

export function demoLogin(role: UserRole): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/demo-login", {
    method: "POST",
    body: { role },
    auth: false,
  });
}

export function fetchCurrentUser(): Promise<{ user: User }> {
  return apiRequest<{ user: User }>("/api/auth/me");
}
