import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { envSchema } from "@noticefox/shared";
import { initRegistry } from "./lookups/registry.js";
import { publicRoutes } from "./routes/public.js";
import { previewRoutes } from "./routes/previews.js";

const env = envSchema.parse(process.env);

const app = Fastify({ logger: true });
await app.register(cors, { origin: [env.APP_ORIGIN, env.ADMIN_ORIGIN] });
await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });

await initRegistry(env.LOOKUP_POLL_SECONDS);
await app.register(publicRoutes);
await app.register(previewRoutes);

app.listen({ port: env.PORT, host: "0.0.0.0" }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
