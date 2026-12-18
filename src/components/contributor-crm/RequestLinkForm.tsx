"use client";

import { useState } from "react";

type Props = { companyId: number };

export default function RequestLinkForm({ companyId }: Props) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/contributor-crm/api/request-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, email }),
      });
      if (res.ok) {
        setStatus("sent");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus("error");
      setMessage(data.error || "Something went wrong. Please try again.");
    } catch {
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
    }
  }

  if (status === "sent") {
    return (
      <p className="mt-6 rounded-lg bg-[#F1F5F9] p-4 text-sm leading-6 text-[#0F172A]">
        If this address received our email about this company, a new link is on its way.
        It can take a few minutes; please also check your spam folder.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 text-left">
      <label htmlFor="request-link-email" className="mb-1 block text-sm font-medium text-[#0F172A]">
        The email address our message was sent to
      </label>
      <input
        id="request-link-email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#1a1a2e]"
        placeholder="name@company.com"
      />
      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-3 w-full rounded-lg bg-[#1a1a2e] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {status === "sending" ? "Sending…" : "Send me a new link"}
      </button>
      {status === "error" && <p className="mt-2 text-sm text-red-600">{message}</p>}
    </form>
  );
}
