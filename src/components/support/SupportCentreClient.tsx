"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  LifeBuoy,
  MessageCircle,
  PackageSearch,
  Palette,
  Search,
  Send,
  Shirt,
} from "lucide-react";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";
import {
  SUPPORT_STATUS_LABELS,
  SUPPORT_TOPICS,
  SUPPORT_TOPIC_LABELS,
  type SupportTopic,
} from "@/lib/customer-experience";

interface SupportTicket {
  id: string;
  ticketCode: string;
  topic: SupportTopic;
  orderReference: string | null;
  message: string;
  status: string;
  resolutionNote: string;
  createdAt: string;
}

const SUPPORT_FAQS = [
  {
    topic: "PAYMENT_CONFIRMATION" as SupportTopic,
    q: "How does manual WhatsApp payment confirmation work?",
    a: "VYBEX currently operates with manual WhatsApp confirmation before payment is collected. After placing an order, review your summary with our studio on WhatsApp — we verify artwork, pricing, and availability before confirming your order as PAID and sending it to print.",
  },
  {
    topic: "BULK_ORDER" as SupportTopic,
    q: "What is the minimum quantity for custom bulk orders?",
    a: `Custom bulk orders require a minimum of ${CUSTOM_BULK_MIN_SHIRTS} shirts total across your order. You can mix Black and White garments, Regular and Oversized fits, and S–XXL sizes wherever stock permits.`,
  },
  {
    topic: "DESIGN_ARTWORK" as SupportTopic,
    q: "Which artwork file format produces the best DTF print?",
    a: "Upload a transparent-background PNG at 300 DPI (or SVG vector) at the intended physical print size. Our 3D Customizer automatically flags low-DPI images and opaque boxes before checkout.",
  },
  {
    topic: "ORDER_HELP" as SupportTopic,
    q: "How can I track an order placed without an account?",
    a: "Visit the Track Order page and enter your VYBEX order reference together with the last 4 digits of your phone number to view live order milestones and history.",
  },
  {
    topic: "SIZING_QUALITY" as SupportTopic,
    q: "What fits are available across products?",
    a: "We offer Regular Fit (structured everyday silhouette) and Oversized Fit (dropped-shoulder boxy drape), sized S through XXL. Check the Size Guide for measurements.",
  },
  {
    topic: "RETURNS_REPLACEMENT" as SupportTopic,
    q: "What if there is a print defect or damaged garment?",
    a: "Open a support request with your order reference and issue summary within 7 days of delivery. Our studio reviews every claim directly via your ticket and WhatsApp thread.",
  },
];

export function SupportCentreClient({
  initialAuthenticated,
  initialCustomer,
  brandName,
  supportEmail,
  whatsappNumber,
}: {
  initialAuthenticated: boolean;
  initialCustomer: { name: string; email: string } | null;
  brandName: string;
  supportEmail: string;
  whatsappNumber: string;
}) {
  const [faqQuery, setFaqQuery] = useState("");
  const [topic, setTopic] = useState<SupportTopic>("ORDER_HELP");
  const [name, setName] = useState(initialCustomer?.name ?? "");
  const [email, setEmail] = useState(initialCustomer?.email ?? "");
  const [phone, setPhone] = useState("");
  const [orderReference, setOrderReference] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    ticketCode: string;
    deliveryNotice: string;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const loadTickets = useCallback(async () => {
    if (!initialAuthenticated) return;
    const res = await fetch("/api/support", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      if (json.ok) setTickets(json.data.tickets ?? []);
    }
  }, [initialAuthenticated]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setSubmitResult(null);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          topic,
          orderReference: orderReference.trim() || null,
          message,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setSubmitError(json.error || "Could not submit your request.");
        return;
      }
      setSubmitResult({
        ticketCode: json.data.ticket.ticketCode,
        deliveryNotice: json.data.deliveryNotice,
      });
      setMessage("");
      setOrderReference("");
      await loadTickets();
    } catch {
      setSubmitError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  const filteredFaqs = SUPPORT_FAQS.filter((f) => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return true;
    return f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q);
  });

  const cleanWhatsapp = whatsappNumber.replace(/\D/g, "");

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Hero */}
      <div className="bg-vx-surface border border-vx-divider rounded-2xl p-6 sm:p-10 space-y-4">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-vx-muted">
          {brandName} Customer Support Centre
        </div>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-vx-heading">
          How can we help with your order?
        </h1>
        <p className="text-sm sm:text-base text-vx-muted max-w-2xl">
          Find clear guidance on custom DTF artwork, bulk orders ({CUSTOM_BULK_MIN_SHIRTS}+ mixed shirts), manual WhatsApp payment confirmation, or open a tracked support request.
        </p>
      </div>

      {/* Quick Help Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            href: "/track-order",
            icon: PackageSearch,
            title: "Track Order",
            desc: "Check live order milestones with your reference & phone digits.",
          },
          {
            href: "/customizer",
            icon: Palette,
            title: "Artwork & 3D Studio",
            desc: "Prepare 300 DPI transparent PNGs and inspect front/back zones.",
          },
          {
            href: "/bulk-orders",
            icon: Shirt,
            title: "Bulk Quote Calculator",
            desc: `Mix colours, fits, and sizes from ${CUSTOM_BULK_MIN_SHIRTS} shirts total.`,
          },
          {
            href: "/account",
            icon: LifeBuoy,
            title: "My Account & Tickets",
            desc: "Review saved designs, order history, and support updates.",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="bg-vx-surface border border-vx-divider rounded-2xl p-5 hover:border-vx-accent transition-colors space-y-2"
            >
              <Icon className="w-5 h-5 text-vx-heading" />
              <div className="font-display font-bold text-base text-vx-heading">
                {card.title}
              </div>
              <p className="text-xs text-vx-muted leading-relaxed">{card.desc}</p>
            </Link>
          );
        })}
      </div>

      {/* Main Split: FAQ + Support Request Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* FAQ Column */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-vx-heading">
              Common Questions
            </h2>
            <Link
              href="/faq"
              className="font-mono text-xs text-vx-heading hover:underline"
            >
              Full FAQ →
            </Link>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-vx-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="Search payment, DPI, bulk orders, sizing…"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-vx-surface border border-vx-input-border text-vx-text text-sm"
            />
          </div>

          <div className="space-y-3">
            {filteredFaqs.map((f, idx) => (
              <details
                key={idx}
                className="group bg-vx-surface border border-vx-divider rounded-xl open:border-vx-accent"
              >
                <summary className="flex items-center justify-between gap-3 p-4 cursor-pointer list-none font-semibold text-sm text-vx-heading select-none">
                  <span>{f.q}</span>
                  <span className="text-vx-muted group-open:rotate-45 transition-transform text-lg leading-none">
                    +
                  </span>
                </summary>
                <div className="px-4 pb-4 pt-1 border-t border-vx-divider text-sm text-vx-muted leading-relaxed">
                  {f.a}
                </div>
              </details>
            ))}
          </div>

          <div className="bg-vx-surface-elevated border border-vx-divider rounded-2xl p-5 space-y-3">
            <div className="font-display font-bold text-base text-vx-heading">
              Direct Studio Channels
            </div>
            <p className="text-xs font-mono text-vx-muted">
              Email: {supportEmail || "Pending configuration in Admin"}
            </p>
            {cleanWhatsapp ? (
              <a
                href={`https://wa.me/${cleanWhatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-mono text-xs font-bold uppercase tracking-wider hover:bg-emerald-800"
              >
                <MessageCircle className="w-4 h-4" /> Chat on WhatsApp{" "}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <p className="text-xs font-mono text-vx-muted">
                WhatsApp number is not yet configured in Admin Settings. Submit a support ticket using the form to reach the studio queue.
              </p>
            )}
          </div>
        </div>

        {/* Support Form Column */}
        <div className="lg:col-span-6">
          <form
            onSubmit={handleSubmit}
            className="bg-vx-surface border border-vx-divider rounded-2xl p-6 sm:p-8 space-y-4"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-vx-heading">
                Open a Support Request
              </h2>
              <p className="text-sm text-vx-muted mt-1">
                Every request receives a ticket code logged in our studio queue.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Topic
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as SupportTopic)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
              >
                {SUPPORT_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {SUPPORT_TOPIC_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                  Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  minLength={7}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                  Order Reference (Optional)
                </label>
                <input
                  type="text"
                  value={orderReference}
                  onChange={(e) => setOrderReference(e.target.value.toUpperCase())}
                  placeholder="VYBEX-..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text font-mono text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                How can we help?
              </label>
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your order question, artwork issue, or bulk quote request…"
                className="w-full px-3.5 py-2.5 rounded-xl bg-vx-bg border border-vx-input-border text-vx-text text-sm resize-none"
              />
            </div>

            {submitError && (
              <div className="p-3 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-mono">
                {submitError}
              </div>
            )}

            {submitResult && (
              <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 space-y-1 text-xs">
                <div className="font-mono font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Ticket Logged: {submitResult.ticketCode}
                </div>
                <p>{submitResult.deliveryNotice}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-widest hover:opacity-95 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? "Submitting…" : "Submit Support Request"}
            </button>
          </form>
        </div>
      </div>

      {/* Signed-in ticket history */}
      {initialAuthenticated && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-vx-heading">
            Your Support History
          </h2>
          {tickets.length === 0 ? (
            <div className="bg-vx-surface border border-vx-divider rounded-2xl p-8 text-center text-sm text-vx-muted">
              No support requests submitted under your account yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-vx-surface border border-vx-divider rounded-2xl p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-vx-heading">
                      {t.ticketCode}
                    </span>
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border border-vx-divider text-vx-text">
                      {SUPPORT_STATUS_LABELS[t.status] ?? t.status}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-vx-muted">
                    {SUPPORT_TOPIC_LABELS[t.topic] ?? t.topic}
                    {t.orderReference ? ` · Ref: ${t.orderReference}` : ""}
                  </div>
                  <p className="text-sm text-vx-text/90 line-clamp-3">{t.message}</p>
                  {t.resolutionNote && (
                    <div className="p-2.5 rounded-lg bg-vx-surface-elevated border border-vx-divider text-xs text-vx-text">
                      <span className="font-mono text-[10px] uppercase text-vx-heading block">
                        Studio Update
                      </span>
                      {t.resolutionNote}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
