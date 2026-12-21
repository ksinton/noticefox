// The admin console's only fetch layer. credentials: "include" carries the
// httpOnly session cookie (nf_admin) that the API sets after login.
import type { ReturnAddress } from "@noticefox/shared";

const API = process.env.NEXT_PUBLIC_API_ORIGIN ?? "http://localhost:4000";

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}${path}`, {
    ...init,
    credentials: "include",
    headers: { ...(init.body ? { "content-type": "application/json" } : {}), ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) {
    const err = new Error(body?.detail ?? `Request failed (${r.status})`) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return body as T;
}

export const adminApi = {
  me: () => call<{ email: string; name: string }>("/v1/admin/me"),
  requestLink: (email: string) => call<{ message: string }>("/v1/admin/auth/magic-link", { method: "POST", body: JSON.stringify({ email }) }),
  verify: (token: string) => call<{ challenge: string; enrol: null | { secret: string; otpauthUrl: string } }>(
    "/v1/admin/auth/verify", { method: "POST", body: JSON.stringify({ token }) }),
  code: (challenge: string, code: string) => call<{ ok: true }>("/v1/admin/auth/code", { method: "POST", body: JSON.stringify({ challenge, code }) }),
  logout: () => call<{ ok: true }>("/v1/admin/auth/logout", { method: "POST" }),
  getReturnAddress: () => call<{ address: ReturnAddress | null }>("/v1/admin/settings/return-address"),
  setReturnAddress: (address: ReturnAddress, reason: string) =>
    call<{ address: ReturnAddress }>("/v1/admin/settings/return-address", { method: "PUT", body: JSON.stringify({ address, reason }) }),
};
