import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";
import { BulkQuoteCalculator } from "@/components/bulk/BulkQuoteCalculator";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Bulk & Team Orders",
  description: "Calculate instant bulk T-shirt estimates and enquire about VYBEX bulk printing for teams, brands, events, and corporate gifting.",
};

export default function BulkOrdersPage() {
  return (
    <div className="vx-bg-gallery min-h-screen text-vx-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="border-b border-vx-border pb-8">
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mb-2">Studio Services</div>
          <h1 className="font-display text-5xl font-bold text-vx-heading">Bulk &amp; Team Orders</h1>
          <p className="mt-3 text-vx-muted max-w-2xl">
            DTF roll printing for teams, brands, events, and merchandise drops. Minimum {CUSTOM_BULK_MIN_SHIRTS} shirts total across mixed colours, fits, and sizes where stock permits. Use the live calculator below for an instant estimate, or send a freeform brief.
          </p>
        </div>

        <BulkQuoteCalculator />

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
          <div className="lg:col-span-2 space-y-6">
            <div className="border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-6 space-y-4 shadow-editorial">
              <h2 className="font-display text-xl font-bold text-vx-heading">Why VYBEX for Bulk?</h2>
              {[
                [`Minimum ${CUSTOM_BULK_MIN_SHIRTS} shirts total`, "Mix colours, fits, and sizes freely across the entire order where stock permits."],
                ["Roll-based DTF efficiency", "Gang-sheeting means lower cost per print on large runs."],
                ["Regular & Oversized", "Mix fits and sizes freely within a single order."],
                ["Both sides printed", "Front and back DTF layouts handled independently."],
                ["WhatsApp-confirmed", "Every job is personally reviewed before print. No surprises."],
              ].map(([title, body]) => (
                <div key={title} className="flex gap-3 items-start">
                  <span className="mt-1.5 w-2 h-2 bg-vx-accent shrink-0" />
                  <div>
                    <div className="font-semibold text-vx-heading text-sm">{title}</div>
                    <div className="text-xs text-vx-muted">{body}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] p-6 text-sm text-vx-muted space-y-2">
              <h3 className="font-display font-bold text-vx-heading">What to include in your enquiry</h3>
              <ul className="list-disc list-inside space-y-1 text-xs">
                <li>Total piece count</li>
                <li>Colour split (Black / White)</li>
                <li>Fit mix (Regular / Oversized)</li>
                <li>Size breakdown (S / M / L / XL / XXL)</li>
                <li>Print sides required (Front, Back, or Both)</li>
                <li>Estimated print dimensions</li>
                <li>Artwork files or design brief</li>
                <li>Required delivery date</li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-3">
            <EnquiryForm
              type="BULK"
              heading="Bulk Order Enquiry"
              submitLabel="Submit Bulk Enquiry"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
