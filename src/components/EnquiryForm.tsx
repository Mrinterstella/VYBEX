"use client";

import React, { useId, useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";

export function EnquiryForm({
  type,
  heading,
  submitLabel,
}: {
  type: "CONTACT" | "BULK";
  heading: string;
  submitLabel: string;
}) {
  const idPrefix = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [estimatedQty, setEstimatedQty] = useState(
    type === "BULK" ? String(CUSTOM_BULK_MIN_SHIRTS) : ""
  );
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          name,
          email,
          phone,
          companyName,
          estimatedQty:
            type === "BULK" && estimatedQty ? Number(estimatedQty) : null,
          message,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || "Could not submit enquiry.");
      } else {
        setSubmittedId(json.data.id);
        setName("");
        setEmail("");
        setPhone("");
        setCompanyName("");
        setMessage("");
      }
    } catch {
      setError("Network error while submitting enquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedId) {
    return (
      <div className="border border-vx-accent bg-vx-surface rounded-[var(--vx-radius)] p-8 space-y-4 shadow-editorial text-vx-ink">
        <div className="inline-flex items-center gap-2 bg-vx-accent text-vx-accent-ink px-3 py-1 font-mono text-xs font-bold uppercase rounded-[var(--vx-radius-sm)]">
          <CheckCircle2 className="w-4 h-4" /> Enquiry Saved
        </div>
        <h3 className="font-display text-2xl font-bold text-vx-heading">
          Thank you — our studio received your {type === "BULK" ? "bulk" : "contact"} enquiry.
        </h3>
        <p className="text-sm text-vx-muted">
          Reference ID: <span className="font-mono text-vx-heading font-semibold">{submittedId}</span>.
          Our team reviews enquiries directly in the VYBEX admin dashboard and will follow up shortly.
        </p>
        <button
          type="button"
          onClick={() => setSubmittedId(null)}
          className="px-4 py-2 border border-vx-border-strong text-xs font-mono uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius-sm)] hover:bg-vx-surface-2 transition-colors"
        >
          Send Another Enquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-6 sm:p-8 space-y-5 shadow-editorial text-vx-ink">
      <h2 className="font-display text-2xl font-bold text-vx-heading">{heading}</h2>

      {error && (
        <div className="p-3 border border-red-500/60 bg-red-500/10 text-red-600 dark:text-red-300 text-sm rounded-[var(--vx-radius-sm)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${idPrefix}-name`} className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5">
            Full Name *
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
            placeholder="Your name"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-phone`} className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5">
            Phone / WhatsApp *
          </label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
            placeholder="+91 ..."
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${idPrefix}-email`} className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5">
            Email *
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
            placeholder="you@brand.com"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-company`} className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5">
            Brand / Organization (Optional)
          </label>
          <input
            id={`${idPrefix}-company`}
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
            placeholder="Studio, Crew, or Company"
          />
        </div>
      </div>

      {type === "BULK" && (
        <div>
          <label htmlFor={`${idPrefix}-qty`} className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5">
            Estimated Quantity (Pieces)
          </label>
          <input
            id={`${idPrefix}-qty`}
            type="number"
            min={CUSTOM_BULK_MIN_SHIRTS}
            max={100000}
            value={estimatedQty}
            onChange={(e) => setEstimatedQty(e.target.value)}
            className="w-full sm:w-48 border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:border-vx-accent"
          />
          <p className="mt-1 text-[11px] font-mono text-vx-muted">
            Minimum {CUSTOM_BULK_MIN_SHIRTS} shirts total across mixed colours, fits, and sizes.
          </p>
        </div>
      )}

      <div>
        <label htmlFor={`${idPrefix}-message`} className="block text-xs font-mono uppercase tracking-wider text-vx-muted mb-1.5">
          Project Details &amp; Print Requirements *
        </label>
        <textarea
          id={`${idPrefix}-message`}
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full border border-vx-border-strong bg-vx-surface-2 text-vx-ink rounded-[var(--vx-radius-sm)] px-3 py-2.5 text-sm placeholder:text-vx-muted/60 focus:outline-none focus:border-vx-accent"
          placeholder={
            type === "BULK"
              ? "Share fit mix (Regular / Oversized), colors (Black / White), size breakdown, front/back DTF print dimensions, and timeline..."
              : "How can our team help?"
          }
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 px-6 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest rounded-[var(--vx-radius)] hover:opacity-90 disabled:opacity-60 transition-opacity"
      >
        <Send className="w-4 h-4" />
        {submitting ? "Submitting..." : submitLabel}
      </button>
    </form>
  );
}
