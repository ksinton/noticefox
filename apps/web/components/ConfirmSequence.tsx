"use client";
// Landing for the two buttons in the "has the tenant paid?" email.
// ?token=...&action=send|stop  ->  POST /v1/sequence-confirmations
import { useEffect, useState } from "react";
import Link from "next/link";
import { postSequenceConfirmation } from "@/lib/api";

export default function ConfirmSequence() {
  const [state, setState] = useState<"working" | "sent" | "stopped" | "error">("working");
  const [detail, setDetail] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const token = q.get("token") ?? "";
    const action = q.get("action");
    if (!token || (action !== "send" && action !== "stop")) { setState("error"); setDetail("This link is incomplete."); return; }
    postSequenceConfirmation(token, action === "send").then((r) => {
      if (r.ok) setState(action === "send" ? "sent" : "stopped");
      else { setState("error"); setDetail(r.detail ?? ""); }
    });
  }, []);
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-3 text-3xl font-extrabold" data-testid="confirm-title">
        {state === "working" ? "One moment…" : state === "sent" ? "Got it — the final notice will go out as scheduled."
          : state === "stopped" ? "Stopped. Nothing more will be sent." : "This link can’t be used."}
      </h1>
      <p className="mt-3 text-slate-600">
        {state === "sent" && "You’ll get a receipt with tracking when it’s mailed."}
        {state === "stopped" && "Glad they paid. Your records stay in your account."}
        {state === "error" && (detail || "It may already have been used, or the step was resolved another way.")}
      </p>
      <Link href="/" className="mt-8 inline-block rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">Home</Link>
    </main>
  );
}
