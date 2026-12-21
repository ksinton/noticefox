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

// ---- Checkout (credentials: "include" so the nf_test_mode cookie reaches the API in dev/test)
export async function postCheckout(body: import("@noticefox/shared").CheckoutRequest): Promise<import("@noticefox/shared").CheckoutResponse> {
  const r = await fetch(`${API}/v1/checkout`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(p?.detail ?? `checkout failed: ${r.status}`);
  }
  return r.json();
}

export async function getCheckoutStatus(ref: string): Promise<import("@noticefox/shared").CheckoutStatusResponse> {
  const r = await fetch(`${API}/v1/checkout/${encodeURIComponent(ref)}/status`, { cache: "no-store" });
  if (!r.ok) throw new Error(`status failed: ${r.status}`);
  return r.json();
}

export async function postSequenceConfirmation(token: string, stillUnpaid: boolean): Promise<{ ok: boolean; action?: string; detail?: string }> {
  const r = await fetch(`${API}/v1/sequence-confirmations`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, stillUnpaid }),
  });
  const j = await r.json().catch(() => ({}));
  return r.ok ? j : { ok: false, detail: j?.detail ?? `failed: ${r.status}` };
}

// ---- Debt-collector stop letter (consumer side; no first-party attestation)
export async function postStopCollectorQuote(stateCode: string): Promise<QuoteResponse> {
  const r = await fetch(`${API}/v1/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ stateCode, noticeTypeSlug: "stop_contact_collector" }),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(p?.detail ?? `quote failed: ${r.status}`);
  }
  return r.json();
}

export async function postStopCollectorPreview(body: import("@noticefox/shared").StopCollectorRequest): Promise<Blob> {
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

// ---- Statutory pre-suit notices (CA CLRA, MA 93A, TX DTPA)
export async function postPresuitQuote(stateCode: string, noticeTypeSlug: string): Promise<QuoteResponse> {
  const r = await fetch(`${API}/v1/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ stateCode, noticeTypeSlug }),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(p?.detail ?? `quote failed: ${r.status}`);
  }
  return r.json();
}

export async function postPresuitPreview(body: import("@noticefox/shared").PresuitRequest): Promise<Blob> {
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

// ---- Harassment / threats stop-contact letter
export async function postStopPersonalQuote(stateCode: string): Promise<QuoteResponse> {
  return postPresuitQuote(stateCode, "stop_contact_personal");   // same consumer-side quote call
}

export async function postStopPersonalPreview(body: import("@noticefox/shared").StopPersonalRequest): Promise<Blob> {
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


export async function getProtectiveOrders(state: string, relationship: string): Promise<{ orders: import("@noticefox/shared").ProtectiveOrderInfo[] }> {
  const q = new URLSearchParams({ state, relationship });
  const r = await fetch(`${API}/v1/protective-orders?${q}`);
  if (!r.ok) throw new Error(`lookup failed: ${r.status}`);
  return r.json();
}

export async function postProtectiveKit(body: import("@noticefox/shared").ProtectiveKitRequest): Promise<Blob> {
  const r = await fetch(`${API}/v1/protective-kit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(p?.detail ?? `kit failed: ${r.status}`);
  }
  return r.blob();
}

/** Attorney-tier waitlist (ARCHITECTURE.md §18.7): stored as feedback with
 *  context 'attorney_waitlist' until a partner firm is signed. */
export async function postAttorneyWaitlist(body: { email: string; stateCode: string; matter: string }): Promise<void> {
  const r = await fetch(`${API}/v1/feedback`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: body.email, stateCode: body.stateCode, context: "attorney_waitlist", message: `matter: ${body.matter}` }),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => null);
    throw new Error(r.status === 429 ? "Too many tries. Please wait a minute and try again." : p?.detail ?? `sign-up failed: ${r.status}`);
  }
}
