// Provider resolution: env defaults, with an optional per-request test-mode
// cookie override that only works when ALLOW_TEST_MODE_COOKIE=true.
import type { FastifyRequest } from "fastify";
import type { Env } from "@noticefox/shared";
import { ResendEmailProvider, MockEmailProvider, type EmailProvider } from "./email.js";
import { LobMailProvider, MockMailProvider, type MailProvider } from "./mail.js";
import { StripePaymentsProvider, MockPaymentsProvider, type PaymentsProvider } from "./payments.js";

export interface Providers {
  email: EmailProvider;
  mail: MailProvider;
  payments: PaymentsProvider;
  testMode: boolean;
}

let env: Env;
let real: Providers | null = null;
let mocks: Providers | null = null;

export function configureProviders(e: Env): void {
  env = e;
  const mockEmail = new MockEmailProvider();
  mocks = {
    email: mockEmail,
    mail: new MockMailProvider(mockEmail),
    payments: new MockPaymentsProvider(env.API_ORIGIN),
    testMode: true,
  };
  const email: EmailProvider = env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY
    ? new ResendEmailProvider(env.RESEND_API_KEY, env.EMAIL_FROM) : mockEmail;
  real = {
    email,
    mail: env.MAIL_PROVIDER === "lob" && env.LOB_API_KEY ? new LobMailProvider(env.LOB_API_KEY) : new MockMailProvider(email),
    payments: env.PAYMENTS_PROVIDER === "stripe" && env.STRIPE_SECRET_KEY
      ? new StripePaymentsProvider(env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET)
      : new MockPaymentsProvider(env.API_ORIGIN),
    testMode: env.PAYMENTS_PROVIDER !== "stripe" || env.MAIL_PROVIDER !== "lob",
  };
}

/** True when this request should run against mocks (cookie override, gated by env). */
export function isTestModeRequest(req: FastifyRequest): boolean {
  if (!env?.ALLOW_TEST_MODE_COOKIE) return false;
  const cookies = (req as FastifyRequest & { cookies?: Record<string, string> }).cookies ?? {};
  return cookies["nf_test_mode"] === "1";
}

export function providersFor(req?: FastifyRequest): Providers {
  if (!real || !mocks) throw new Error("providers not configured — call configureProviders() at boot");
  return req && isTestModeRequest(req) ? mocks : real;
}
export function realProviders(): Providers { return providersFor(); }
export function mockProviders(): Providers { if (!mocks) throw new Error("not configured"); return mocks; }
