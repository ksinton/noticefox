import { z } from "zod";

/** Validated at API boot — fail fast on a misconfigured environment. */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url().or(z.string().startsWith("mysql://")),
  SESSION_SECRET: z.string().min(16),
  ADMIN_SESSION_SECRET: z.string().min(16),
  PII_ENC_KEY: z.string().min(16),
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  LOB_API_KEY: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  R2_ENDPOINT: z.string().default(""),
  R2_BUCKET: z.string().default(""),
  R2_ACCESS_KEY: z.string().default(""),
  R2_SECRET: z.string().default(""),
  APP_ORIGIN: z.string().default("http://localhost:3000"),
  ADMIN_ORIGIN: z.string().default("http://localhost:3100"),
  API_ORIGIN: z.string().default("http://localhost:4000"),
  LOOKUP_POLL_SECONDS: z.coerce.number().int().positive().default(60),
  PORT: z.coerce.number().int().positive().default(4000),

  // ---- Provider adapters (architecture: real vs mock, selectable per env) ----
  PAYMENTS_PROVIDER: z.enum(["stripe", "mock"]).default("mock"),
  MAIL_PROVIDER: z.enum(["lob", "mock"]).default("mock"),
  EMAIL_PROVIDER: z.enum(["resend", "mock"]).default("mock"),
  /** When true, a request carrying cookie nf_test_mode=1 uses mock providers.
   *  NEVER true in production. */
  ALLOW_TEST_MODE_COOKIE: z.preprocess((v) => v === true || v === "true" || v === "1", z.boolean()).default(false),
  EMAIL_FROM: z.string().default("NoticeFox <notices@noticefox.com>"),
  OWNER_ALERT_EMAIL: z.string().default("kimsinton@gmail.com"),
  /** Append-only transaction log directory (mount a Railway volume here). */
  TXLOG_DIR: z.string().default("./txlog"),
});
export type Env = z.infer<typeof envSchema>;
