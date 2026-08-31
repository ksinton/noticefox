// Physical-mail provider: Lob (real) or mock (emails the PDF to the sender).
import type { Party } from "@noticefox/shared";
import { withTx } from "../services/txlog.js";
import type { EmailProvider } from "./email.js";
import { mockMailEmail } from "../services/emails.js";

export interface MailRequest {
  idempotencyKey: string;        // letter id — Lob dedupes on this
  to: Party;
  from: Party;
  pdf: Buffer;
  mailClass: "first_class" | "certified_mail" | "certified_err";
  description: string;
  senderEmail?: string;          // mock mode: where to email the would-be letter
}
export interface MailResult { providerId: string; expectedDeliveryDate?: string; trackingNumber?: string }
export interface MailProvider {
  readonly name: "lob" | "mock";
  sendLetter(req: MailRequest): Promise<MailResult>;
}

function lobAddress(p: Party) {
  return {
    name: p.name, address_line1: p.addrLine1, address_line2: p.addrLine2 ?? "",
    address_city: p.city, address_state: p.stateCode, address_zip: p.zip,
  };
}

export class LobMailProvider implements MailProvider {
  readonly name = "lob" as const;
  constructor(private apiKey: string) {}
  sendLetter(req: MailRequest): Promise<MailResult> {
    return withTx("mail.send", { provider: "lob", idempotencyKey: req.idempotencyKey, mailClass: req.mailClass, toZip: req.to.zip }, async () => {
      const form = new FormData();
      form.set("description", req.description);
      for (const [k, v] of Object.entries(lobAddress(req.to))) form.set(`to[${k}]`, v);
      for (const [k, v] of Object.entries(lobAddress(req.from))) form.set(`from[${k}]`, v);
      form.set("file", new Blob([new Uint8Array(req.pdf)], { type: "application/pdf" }), "letter.pdf");
      form.set("color", "false");
      form.set("double_sided", "false");
      if (req.mailClass === "certified_mail") form.set("extra_service", "certified");
      if (req.mailClass === "certified_err") form.set("extra_service", "certified_return_receipt");
      form.set("use_type", "operational");
      const r = await fetch("https://api.lob.com/v1/letters", {
        method: "POST",
        headers: {
          authorization: "Basic " + Buffer.from(`${this.apiKey}:`).toString("base64"),
          "idempotency-key": req.idempotencyKey,
        },
        body: form,
      });
      if (!r.ok) throw new Error(`Lob ${r.status}: ${await r.text()}`);
      const j = (await r.json()) as { id: string; expected_delivery_date?: string; tracking_number?: string };
      return { providerId: j.id, expectedDeliveryDate: j.expected_delivery_date, trackingNumber: j.tracking_number };
    });
  }
}

export class MockMailProvider implements MailProvider {
  readonly name = "mock" as const;
  constructor(private email: EmailProvider) {}
  sendLetter(req: MailRequest): Promise<MailResult> {
    return withTx("mail.send", { provider: "mock", idempotencyKey: req.idempotencyKey, mailClass: req.mailClass, toZip: req.to.zip }, async () => {
      const id = `mock_ltr_${req.idempotencyKey}_${Date.now()}`;
      if (req.senderEmail) {
        const m = mockMailEmail({ description: req.description, toName: req.to.name, mailClass: req.mailClass.replace(/_/g, " ") });
        await this.email.send({ to: req.senderEmail, subject: m.subject, html: m.html,
          attachments: [{ filename: "letter.pdf", content: req.pdf }] });
      }
      return { providerId: id, trackingNumber: `9400MOCK${req.idempotencyKey}`, expectedDeliveryDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10) };
    });
  }
}
