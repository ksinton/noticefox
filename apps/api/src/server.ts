import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import cookie from "@fastify/cookie";
import formbody from "@fastify/formbody";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { envSchema } from "@noticefox/shared";
import { initRegistry } from "./lookups/registry.js";
import { publicRoutes } from "./routes/public.js";
import { previewRoutes } from "./routes/previews.js";
import { feedbackRoutes } from "./routes/feedback.js";
import { confirmationRoutes } from "./routes/confirmations.js";
import { checkoutRoutes } from "./routes/checkout.js";
import { startJobWorker } from "./services/jobs.js";
import { configureProviders } from "./providers/index.js";
import { configureTxLog } from "./services/txlog.js";
import { configurePii } from "./services/pii.js";
import { configureFulfillment } from "./services/fulfillment.js";
import { registerSequenceProcessors } from "./services/sequenceProcessors.js";
import { configureAdminAuth } from "./services/adminAuth.js";
import { configurePartyKeys } from "./services/partyKey.js";
import { adminRoutes } from "./routes/admin.js";
import { protectiveKitRoutes } from "./routes/protectiveKit.js";

// Local dev: load the repo-root .env before validating. Node built-in, no deps.
// In production (Railway) there is no .env and vars come from the environment —
// loadEnvFile throws there, which we ignore.
try {
  const here = dirname(fileURLToPath(import.meta.url));
  process.loadEnvFile(join(here, "../../../.env"));
} catch { /* no .env — expected in production */ }

const parsedEnv = envSchema.safeParse(process.env);
if (!parsedEnv.success) {
  const missing = parsedEnv.error.issues.map((i) => i.path.join(".")).join(", ");
  console.error(
    `\n[noticefox] Missing or invalid environment variables: ${missing}\n` +
    `Local dev: copy .env.example to .env in the repo root, then restart.\n` +
    `  cp .env.example .env\n`
  );
  process.exit(1);
}
const env = parsedEnv.data;

if (env.NODE_ENV === "production" && env.ALLOW_TEST_MODE_COOKIE) {
  console.error("[noticefox] ALLOW_TEST_MODE_COOKIE must not be true in production");
  process.exit(1);
}

// Wire the side-effect layer: txlog, PII crypto, provider adapters (real vs mock).
configureTxLog(env.TXLOG_DIR);
configurePii(env.PII_ENC_KEY);
configureProviders(env);
configureFulfillment({ appOrigin: env.APP_ORIGIN, ownerAlertEmail: env.OWNER_ALERT_EMAIL });
registerSequenceProcessors({ appOrigin: env.APP_ORIGIN, ownerAlertEmail: env.OWNER_ALERT_EMAIL });
configureAdminAuth({ sessionSecret: env.ADMIN_SESSION_SECRET });
configurePartyKeys(env.SESSION_SECRET);

const app = Fastify({ logger: true });
await app.register(cors, { origin: [env.APP_ORIGIN, env.ADMIN_ORIGIN], credentials: true });
await app.register(cookie);
await app.register(formbody);
await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });

await initRegistry(env.LOOKUP_POLL_SECONDS);
await app.register(publicRoutes);
await app.register(previewRoutes);
await app.register(feedbackRoutes);
await app.register(protectiveKitRoutes);
await app.register(confirmationRoutes);
await app.register(adminRoutes, { adminOrigin: env.ADMIN_ORIGIN, ownerAlertEmail: env.OWNER_ALERT_EMAIL, secureCookies: env.NODE_ENV === "production" });
await app.register(checkoutRoutes, { appOrigin: env.APP_ORIGIN, allowTestModeCookie: env.ALLOW_TEST_MODE_COOKIE });
startJobWorker();
app.log.info({
  payments: env.PAYMENTS_PROVIDER, mail: env.MAIL_PROVIDER, email: env.EMAIL_PROVIDER,
  testModeCookie: env.ALLOW_TEST_MODE_COOKIE, txlog: env.TXLOG_DIR,
}, "providers configured");

app.listen({ port: env.PORT, host: "0.0.0.0" }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
