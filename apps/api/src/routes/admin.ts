// /v1/admin/*: admin console API. Login endpoints are public but tightly
// rate-limited; everything else requires a session cookie (8 hours) and writes
// admin_audit with a reason. Sensitive actions email the owner (§14).
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { ZodSchema } from "zod";
import {
  adminMagicLinkRequestSchema, adminVerifyRequestSchema, adminCodeRequestSchema, returnAddressUpdateSchema,
} from "@noticefox/shared";
import {
  createAdminMagicLink, openChallenge, completeChallenge, sessionFromToken, revokeSession, audit,
  AdminAuthError, ADMIN_ACTION, ADMIN_SESSION_HOURS, type AdminSession,
} from "../services/adminAuth.js";
import { getReturnAddress, setReturnAddress } from "../services/settings.js";
import { adminMagicLinkEmail, ownerAlertEmail } from "../services/emails.js";
import { providersFor } from "../providers/index.js";

export const ADMIN_COOKIE = "nf_admin";

declare module "fastify" {
  interface FastifyRequest { admin?: AdminSession }
}

function bad(reply: FastifyReply, status: number, title: string, detail: string) {
  return reply.status(status).send({ type: "about:blank", title, status, detail });
}
function parse<T>(schema: ZodSchema<T>, req: FastifyRequest, reply: FastifyReply): T | null {
  const p = schema.safeParse(req.body);
  if (!p.success) {
    bad(reply, 400, "Invalid request", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    return null;
  }
  return p.data;
}

export async function adminRoutes(app: FastifyInstance, opts: { adminOrigin: string; ownerAlertEmail: string; secureCookies: boolean }): Promise<void> {
  const strict = { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } };

  // ---- login step 1: email a sign-in link (same answer whether or not the email is an admin)
  app.post("/v1/admin/auth/magic-link", strict, async (req, reply) => {
    const body = parse(adminMagicLinkRequestSchema, req, reply);
    if (!body) return;
    const link = await createAdminMagicLink(body.email);
    if (link) {
      const url = `${opts.adminOrigin}/login/verify/?token=${encodeURIComponent(link.token)}`;
      const m = adminMagicLinkEmail({ url });
      await providersFor(req).email.send({ to: link.adminEmail, subject: m.subject, html: m.html });
    }
    return { ok: true, message: "If that email belongs to an admin, a sign-in link is on its way. It works once, for 15 minutes." };
  });

  // ---- login step 2: spend the link, get a code challenge (+ enrolment on first login)
  app.post("/v1/admin/auth/verify", strict, async (req, reply) => {
    const body = parse(adminVerifyRequestSchema, req, reply);
    if (!body) return;
    try {
      return await openChallenge(body.token);
    } catch (e) {
      if (e instanceof AdminAuthError) return bad(reply, e.status, e.code, e.message);
      throw e;
    }
  });

  // ---- login step 3: authenticator code -> session cookie
  app.post("/v1/admin/auth/code", { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } }, async (req, reply) => {
    const body = parse(adminCodeRequestSchema, req, reply);
    if (!body) return;
    try {
      const r = await completeChallenge(body.challenge, body.code);
      reply.setCookie(ADMIN_COOKIE, r.sessionToken, {
        path: "/v1/admin", httpOnly: true, sameSite: "strict", secure: opts.secureCookies, maxAge: ADMIN_SESSION_HOURS * 3600,
      });
      if (r.enrolled && opts.ownerAlertEmail) {
        const m = ownerAlertEmail({ title: "Admin authenticator enrolled", detail: `Admin #${r.adminId} set up an authenticator app and signed in.` });
        await providersFor(req).email.send({ to: opts.ownerAlertEmail, subject: m.subject, html: m.html }).catch(() => {});
      }
      return { ok: true };
    } catch (e) {
      if (e instanceof AdminAuthError) return bad(reply, e.status, e.code, e.message);
      throw e;
    }
  });

  // ---- everything below needs a session
  app.register(async (authed) => {
    authed.addHook("preHandler", async (req, reply) => {
      const s = await sessionFromToken(req.cookies[ADMIN_COOKIE]);
      if (!s) return bad(reply, 401, "unauthorized", "Please sign in.");
      req.admin = s;
    });

    authed.get("/v1/admin/me", async (req) => ({ email: req.admin!.email, name: req.admin!.name }));

    authed.post("/v1/admin/auth/logout", async (req, reply) => {
      await revokeSession(req.cookies[ADMIN_COOKIE]);
      reply.clearCookie(ADMIN_COOKIE, { path: "/v1/admin" });
      return { ok: true };
    });

    authed.get("/v1/admin/settings/return-address", async () => ({ address: await getReturnAddress() }));

    authed.put("/v1/admin/settings/return-address", async (req, reply) => {
      const body = parse(returnAddressUpdateSchema, req, reply);
      if (!body) return;
      const admin = req.admin!;
      const before = await setReturnAddress(body.address, admin.adminId);
      await audit(admin.adminId, ADMIN_ACTION.setting_change, "app_settings", null, body.reason,
        { key: "return_address", before, after: body.address });
      if (opts.ownerAlertEmail) {
        const m = ownerAlertEmail({
          title: "Return address changed",
          detail: `${admin.email} changed the harassment-letter return address.\nReason: ${body.reason}\n\nNew:\n${[body.address.name, body.address.addrLine1, body.address.addrLine2, `${body.address.city}, ${body.address.stateCode} ${body.address.zip}`].filter(Boolean).join("\n")}`,
        });
        await providersFor(req).email.send({ to: opts.ownerAlertEmail, subject: m.subject, html: m.html }).catch(() => {});
      }
      return { address: body.address };
    });
  });
}
