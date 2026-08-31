// Email provider: Resend (real) or mock (mock_outbox table).
import { exec } from "@noticefox/db";
import { withTx } from "../services/txlog.js";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{ filename: string; content: Buffer }>;
}
export interface EmailProvider {
  readonly name: "resend" | "mock";
  send(msg: EmailMessage): Promise<{ id: string }>;
}

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend" as const;
  constructor(private apiKey: string, private from: string) {}
  send(msg: EmailMessage): Promise<{ id: string }> {
    return withTx("email.send", { provider: "resend", to: msg.to, subject: msg.subject }, async () => {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from: this.from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text,
          attachments: msg.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
        }),
      });
      if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
      const j = (await r.json()) as { id: string };
      return { id: j.id };
    });
  }
}

export class MockEmailProvider implements EmailProvider {
  readonly name = "mock" as const;
  send(msg: EmailMessage): Promise<{ id: string }> {
    return withTx("email.send", { provider: "mock", to: msg.to, subject: msg.subject }, async () => {
      const res = await exec(
        "INSERT INTO mock_outbox (to_email, subject, html, attachments_json) VALUES (?, ?, ?, ?)",
        [msg.to, msg.subject, msg.html,
         msg.attachments ? JSON.stringify(msg.attachments.map((a) => ({ filename: a.filename, bytes: a.content.length }))) : null],
      );
      return { id: `mock_email_${res.insertId}` };
    });
  }
}
