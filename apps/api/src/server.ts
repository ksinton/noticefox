import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { envSchema } from "@noticefox/shared";
import { initRegistry } from "./lookups/registry.js";
import { publicRoutes } from "./routes/public.js";
import { previewRoutes } from "./routes/previews.js";
import { feedbackRoutes } from "./routes/feedback.js";
import { confirmationRoutes } from "./routes/confirmations.js";
import { startJobWorker } from "./services/jobs.js";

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

const app = Fastify({ logger: true });
await app.register(cors, { origin: [env.APP_ORIGIN, env.ADMIN_ORIGIN] });
await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });

await initRegistry(env.LOOKUP_POLL_SECONDS);
await app.register(publicRoutes);
await app.register(previewRoutes);
await app.register(feedbackRoutes);
await app.register(confirmationRoutes);
startJobWorker();

app.listen({ port: env.PORT, host: "0.0.0.0" }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
