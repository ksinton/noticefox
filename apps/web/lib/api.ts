// Typed fetch wrappers — the ONLY place the SPA talks to the API.
import type { QuoteRequest, QuoteResponse } from "@noticefox/shared";

const API = process.env.NEXT_PUBLIC_API_ORIGIN ?? "http://localhost:4000";

export async function getStats(): Promise<{ lettersSent: number }> {
  const r = await fetch(`${API}/v1/stats`);
  if (!r.ok) throw new Error(`stats failed: ${r.status}`);
  return r.json();
}

export async function postQuote(body: QuoteRequest): Promise<QuoteResponse> {
  const r = await fetch(`${API}/v1/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(p?.detail ?? `quote failed: ${r.status}`);
  }
  return r.json();
}

export async function postPreview(body: import("@noticefox/shared").PreviewRequest): Promise<Blob> {
  const r = await fetch(`${API}/v1/previews`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(p?.detail ?? `preview failed: ${r.status}`);
  }
  return r.blob();
}

export async function postLandlordPreview(body: import("@noticefox/shared").PayOrQuitRequest): Promise<Blob> {
  const r = await fetch(`${API}/v1/previews`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(p?.detail ?? `preview failed: ${r.status}`);
  }
  return r.blob();
}

export async function postFeedback(body: {
  email?: string; stateCode?: string; context?: string; message: string; donationIntentCents?: number;
}): Promise<void> {
  await fetch(`${API}/v1/feedback`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => {});  // fire-and-forget; feedback must never block the flow
}
